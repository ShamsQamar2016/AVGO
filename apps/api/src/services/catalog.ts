import type { BusinessDto, Condition, ListingDto, ListingStatus, Paginated, PriceStatsDto } from '@garago/shared';
import { and, asc, count, desc, eq, gt, gte, inArray, lte, or, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db';
import { businesses, listingCompat, listings, serviceOfferings } from '../db/schema';
import { paginated } from '../lib/dto';
import { containsAll, matchCount, planQuery, requiredMatches } from '../lib/search';
import type { Views } from './views';

export interface ListingSearch {
  q?: string;
  category?: string;
  make?: string;
  model?: string;
  year?: number;
  condition?: Condition;
  region?: string;
  priceMin?: number;
  priceMax?: number;
  businessId?: string;
  sort?: 'new' | 'price_asc' | 'price_desc';
  page?: number;
  pageSize?: number;
  /** Owner views list other statuses and do not require an active business. */
  statuses?: ListingStatus[];
  excludeId?: string;
}

export interface BusinessSearch {
  q?: string;
  kind?: 'parts' | 'services';
  category?: string;
  region?: string;
  lat?: number;
  lng?: number;
  sort?: 'rating' | 'distance' | 'new';
  page?: number;
  pageSize?: number;
}

function compatExists(make: string, model?: string | null, year?: number | null): SQL {
  return sql`exists (select 1 from ${listingCompat} c where c.listing_id = ${listings.id} and c.make_slug = ${make}${
    model ? sql` and (c.model_slug is null or c.model_slug = ${model})` : sql``
  }${year ? sql` and (c.year_from is null or c.year_from <= ${year}) and (c.year_to is null or c.year_to >= ${year})` : sql``})`;
}

/** A year narrows results only for listings that declare compatibility; others still show. */
function yearLenient(year: number): SQL {
  return sql`(${listings.isUniversal}
    or not exists (select 1 from ${listingCompat} c where c.listing_id = ${listings.id})
    or exists (select 1 from ${listingCompat} c where c.listing_id = ${listings.id}
      and (c.year_from is null or c.year_from <= ${year}) and (c.year_to is null or c.year_to >= ${year})))`;
}

/** Great-circle distance in km between a business and a point. */
export function distanceSql(lat: number, lng: number): SQL<number> {
  return sql<number>`(6371 * 2 * asin(sqrt(
    power(sin(radians(${businesses.lat} - ${lat}::double precision) / 2), 2) +
    cos(radians(${lat}::double precision)) * cos(radians(${businesses.lat})) *
    power(sin(radians(${businesses.lng} - ${lng}::double precision) / 2), 2))))`;
}

/** Bayesian rating: a few reviews do not outrank many good ones. */
const weightedRating = sql`((${businesses.ratingAvg} * ${businesses.ratingCount} + 4.0 * 3) / (${businesses.ratingCount} + 3))`;

export function createCatalog(db: Db, views: Views) {
  function listingFilters(p: ListingSearch): { where: SQL; score: SQL<number> | null } {
    const conds: SQL[] = [];
    if (p.statuses?.length) {
      conds.push(inArray(listings.status, p.statuses));
    } else {
      conds.push(eq(listings.status, 'active'), eq(businesses.status, 'active'));
    }
    if (p.category) conds.push(eq(listings.categorySlug, p.category));
    if (p.condition) conds.push(eq(listings.condition, p.condition));
    if (p.region) conds.push(eq(businesses.regionSlug, p.region));
    if (p.priceMin != null) conds.push(gte(listings.price, p.priceMin));
    if (p.priceMax != null) conds.push(lte(listings.price, p.priceMax));
    if (p.businessId) conds.push(eq(listings.businessId, p.businessId));
    if (p.excludeId) conds.push(sql`${listings.id} <> ${p.excludeId}`);

    if (p.make) conds.push(or(eq(listings.isUniversal, true), compatExists(p.make, p.model, p.year))!);
    else if (p.year) conds.push(yearLenient(p.year));

    let score: SQL<number> | null = null;
    const plan = planQuery(p.q);
    if (plan) {
      const { parsed, terms, carWords } = plan;
      if (!p.make && parsed.makeSlug) {
        // The car named in the text: declared compatibility, or the car's name in the text.
        const options: SQL[] = [compatExists(parsed.makeSlug, parsed.modelSlug)];
        if (carWords.length) options.push(containsAll(listings.searchText, carWords));
        if (terms.length) options.push(eq(listings.isUniversal, true));
        conds.push(or(...options)!);
      }
      if (!p.year && parsed.year) conds.push(yearLenient(parsed.year));
      if (terms.length) {
        score = matchCount(listings.searchText, terms);
        conds.push(sql`${score} >= ${requiredMatches(terms.length)}`);
      }
    }
    return { where: and(...conds)!, score };
  }

  async function searchListings(p: ListingSearch): Promise<Paginated<ListingDto>> {
    const page = p.page ?? 1;
    const pageSize = p.pageSize ?? 20;
    const { where, score } = listingFilters(p);

    const [{ total }] = (await db
      .select({ total: count() })
      .from(listings)
      .innerJoin(businesses, eq(listings.businessId, businesses.id))
      .where(where)) as [{ total: number }];
    if (!total) return paginated([], 0, page, pageSize);

    const order: SQL[] = [];
    const sort = p.sort ?? 'new';
    if (score && sort === 'new') order.push(desc(score));
    if (sort === 'price_asc') order.push(asc(listings.price));
    else if (sort === 'price_desc') order.push(desc(listings.price));
    order.push(desc(listings.createdAt), desc(listings.id));

    const rows = await db
      .select({ listing: listings, business: businesses })
      .from(listings)
      .innerJoin(businesses, eq(listings.businessId, businesses.id))
      .where(where)
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return paginated(await views.listingDtos(rows), total, page, pageSize);
  }

  async function priceStats(p: Pick<ListingSearch, 'q' | 'category' | 'make' | 'model' | 'condition' | 'region'>): Promise<PriceStatsDto> {
    const { where } = listingFilters(p);
    const [row] = await db
      .select({
        n: count(),
        min: sql<number | null>`min(${listings.price})`,
        median: sql<number | null>`percentile_cont(0.5) within group (order by ${listings.price})`,
        max: sql<number | null>`max(${listings.price})`,
      })
      .from(listings)
      .innerJoin(businesses, eq(listings.businessId, businesses.id))
      .where(and(where, gt(listings.price, 0)));
    const num = (v: number | string | null | undefined) => (v == null ? null : Math.round(Number(v)));
    return { count: row?.n ?? 0, min: num(row?.min), median: num(row?.median), max: num(row?.max) };
  }

  async function searchBusinesses(p: BusinessSearch): Promise<Paginated<BusinessDto>> {
    const page = p.page ?? 1;
    const pageSize = p.pageSize ?? 20;
    const conds: SQL[] = [eq(businesses.status, 'active')];
    if (p.kind === 'parts') conds.push(eq(businesses.sellsParts, true));
    if (p.kind === 'services') conds.push(eq(businesses.providesServices, true));
    if (p.category) {
      conds.push(
        sql`exists (select 1 from ${serviceOfferings} o where o.business_id = ${businesses.id} and o.category_slug = ${p.category} and o.is_active)`,
      );
    }
    if (p.region) conds.push(eq(businesses.regionSlug, p.region));

    let score: SQL<number> | null = null;
    const plan = planQuery(p.q);
    if (plan?.terms.length) {
      score = matchCount(businesses.searchText, plan.terms);
      conds.push(sql`${score} >= ${requiredMatches(plan.terms.length)}`);
    }
    const where = and(...conds)!;
    const hasPoint = p.lat != null && p.lng != null;
    const distance = hasPoint ? distanceSql(p.lat!, p.lng!) : null;

    const [{ total }] = (await db.select({ total: count() }).from(businesses).where(where)) as [{ total: number }];
    if (!total) return paginated([], 0, page, pageSize);

    const sort = p.sort === 'distance' && !distance ? 'rating' : (p.sort ?? 'rating');
    const order: SQL[] = [];
    if (sort === 'distance') order.push(asc(distance!));
    else if (sort === 'new') order.push(desc(businesses.createdAt));
    else {
      if (score) order.push(desc(score));
      order.push(desc(weightedRating), desc(businesses.isVerified), desc(businesses.ratingCount));
    }
    order.push(desc(businesses.id));

    const rows = await db
      .select({ business: businesses, distance: distance ?? sql<null>`null` })
      .from(businesses)
      .where(where)
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const distances = new Map(rows.map((r) => [r.business.id, r.distance == null ? null : Number(r.distance)]));
    const items = await views.businessDtos(
      rows.map((r) => r.business),
      { distances },
    );
    return paginated(items, total, page, pageSize);
  }

  return { searchListings, searchBusinesses, priceStats };
}

export type Catalog = ReturnType<typeof createCatalog>;
