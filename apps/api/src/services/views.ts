import {
  maskPhone,
  type BookingDto,
  type BusinessDto,
  type ListingDto,
  type OfferDto,
  type OrderDto,
  type PartRequestDto,
  type ReviewDto,
} from '@garago/shared';
import { and, count, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { businesses, listingCompat, offers, reviews, serviceOfferings, users } from '../db/schema';
import type {
  BookingRow,
  BusinessRow,
  CompatRow,
  ListingRow,
  Mappers,
  OfferRow,
  OrderRow,
  PersonRef,
  RequestRow,
  ReviewRow,
  UserRow,
} from '../lib/dto';

const unique = <T>(values: T[]) => [...new Set(values)];

/** Loads related rows in batches and turns rows into response DTOs. */
export function createViews(db: Db, map: Mappers) {
  async function businessesById(ids: string[]): Promise<Map<string, BusinessRow>> {
    const list = unique(ids);
    if (!list.length) return new Map();
    const rows = await db.select().from(businesses).where(inArray(businesses.id, list));
    return new Map(rows.map((r) => [r.id, r]));
  }

  async function usersById(ids: string[]): Promise<Map<string, UserRow>> {
    const list = unique(ids);
    if (!list.length) return new Map();
    const rows = await db.select().from(users).where(inArray(users.id, list));
    return new Map(rows.map((r) => [r.id, r]));
  }

  async function compatByListing(ids: string[]): Promise<Map<string, CompatRow[]>> {
    const out = new Map<string, CompatRow[]>();
    if (!ids.length) return out;
    const rows = await db.select().from(listingCompat).where(inArray(listingCompat.listingId, unique(ids)));
    for (const row of rows) {
      const list = out.get(row.listingId) ?? [];
      list.push(row);
      out.set(row.listingId, list);
    }
    return out;
  }

  async function businessExtras(ids: string[]) {
    const out = new Map<string, { serviceCategories: string[]; minPrice: number | null }>();
    if (!ids.length) return out;
    const rows = await db
      .select({
        businessId: serviceOfferings.businessId,
        categories: sql<string[]>`array_agg(distinct ${serviceOfferings.categorySlug})`,
        minPrice: sql<number | null>`min(${serviceOfferings.priceFrom})`,
      })
      .from(serviceOfferings)
      .where(and(inArray(serviceOfferings.businessId, unique(ids)), eq(serviceOfferings.isActive, true)))
      .groupBy(serviceOfferings.businessId);
    for (const r of rows) {
      out.set(r.businessId, { serviceCategories: r.categories ?? [], minPrice: r.minPrice == null ? null : Number(r.minPrice) });
    }
    return out;
  }

  const person = (u: UserRow | undefined, mask = false): PersonRef =>
    u ? { id: u.id, name: u.name, phone: mask ? maskPhone(u.phone) || null : u.phone } : { id: '', name: null, phone: null };

  async function listingDtos(rows: Array<{ listing: ListingRow; business: BusinessRow }>): Promise<ListingDto[]> {
    const compat = await compatByListing(rows.map((r) => r.listing.id));
    return rows.map((r) => map.listing(r.listing, r.business, compat.get(r.listing.id) ?? []));
  }

  async function listings(rows: ListingRow[]): Promise<ListingDto[]> {
    const biz = await businessesById(rows.map((r) => r.businessId));
    return listingDtos(rows.filter((r) => biz.has(r.businessId)).map((listing) => ({ listing, business: biz.get(listing.businessId)! })));
  }

  async function businessDtos(
    rows: BusinessRow[],
    opts: { distances?: Map<string, number | null>; includeOwner?: boolean } = {},
  ): Promise<BusinessDto[]> {
    const extras = await businessExtras(rows.map((r) => r.id));
    return rows.map((row) =>
      map.business(row, {
        ...extras.get(row.id),
        distanceKm: opts.distances?.get(row.id) ?? null,
        includeOwner: opts.includeOwner,
      }),
    );
  }

  async function reviewedBookings(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const rows = await db
      .select({ id: reviews.bookingId })
      .from(reviews)
      .where(and(inArray(reviews.bookingId, unique(ids)), isNotNull(reviews.bookingId)));
    return new Set(rows.map((r) => r.id!));
  }

  async function reviewedOrders(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const rows = await db
      .select({ id: reviews.orderId })
      .from(reviews)
      .where(and(inArray(reviews.orderId, unique(ids)), isNotNull(reviews.orderId)));
    return new Set(rows.map((r) => r.id!));
  }

  async function bookings(rows: BookingRow[], viewerId: string | null): Promise<BookingDto[]> {
    const [biz, people, reviewed] = await Promise.all([
      businessesById(rows.map((r) => r.businessId)),
      usersById(rows.map((r) => r.customerId)),
      reviewedBookings(rows.filter((r) => r.status === 'completed').map((r) => r.id)),
    ]);
    return rows
      .filter((r) => biz.has(r.businessId))
      .map((r) =>
        map.booking(
          r,
          biz.get(r.businessId)!,
          person(people.get(r.customerId)),
          r.status === 'completed' && r.customerId === viewerId && !reviewed.has(r.id),
        ),
      );
  }

  async function orders(rows: OrderRow[], viewerId: string | null): Promise<OrderDto[]> {
    const [biz, people, reviewed] = await Promise.all([
      businessesById(rows.map((r) => r.businessId)),
      usersById(rows.map((r) => r.customerId)),
      reviewedOrders(rows.filter((r) => r.status === 'completed').map((r) => r.id)),
    ]);
    return rows
      .filter((r) => biz.has(r.businessId))
      .map((r) =>
        map.order(
          r,
          biz.get(r.businessId)!,
          person(people.get(r.customerId)),
          r.status === 'completed' && r.customerId === viewerId && !reviewed.has(r.id),
        ),
      );
  }

  async function offerDtos(rows: OfferRow[]): Promise<OfferDto[]> {
    const biz = await businessesById(rows.map((r) => r.businessId));
    return rows.filter((r) => biz.has(r.businessId)).map((r) => map.offer(r, biz.get(r.businessId)!));
  }

  /**
   * Part requests as seen by `viewer`. The customer's phone is shown in full to the customer
   * and admins, and to a seller whose offer was accepted; other sellers see it masked.
   * `asBusinessId` adds that business's own offer as `myOffer`.
   */
  async function requests(
    rows: RequestRow[],
    viewer: { userId: string | null; isAdmin?: boolean; asBusinessId?: string; ownBusinessIds?: string[] },
  ): Promise<PartRequestDto[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [people, counts, related] = await Promise.all([
      usersById(rows.map((r) => r.customerId)),
      db
        .select({ requestId: offers.requestId, n: count() })
        .from(offers)
        .where(and(inArray(offers.requestId, ids), inArray(offers.status, ['active', 'accepted'])))
        .groupBy(offers.requestId),
      viewer.ownBusinessIds?.length || viewer.asBusinessId
        ? db
            .select()
            .from(offers)
            .where(
              and(
                inArray(offers.requestId, ids),
                inArray(offers.businessId, unique([...(viewer.ownBusinessIds ?? []), ...(viewer.asBusinessId ? [viewer.asBusinessId] : [])])),
              ),
            )
        : Promise.resolve([] as OfferRow[]),
    ]);
    const countMap = new Map(counts.map((c) => [c.requestId, c.n]));
    const myOfferRows = viewer.asBusinessId ? related.filter((o) => o.businessId === viewer.asBusinessId) : [];
    const myOffers = new Map<string, OfferDto>();
    if (myOfferRows.length) {
      for (const dto of await offerDtos(myOfferRows)) myOffers.set(dto.requestId, dto);
    }
    return rows.map((r) => {
      const isOwner = viewer.userId === r.customerId;
      const accepted = related.some((o) => o.requestId === r.id && o.status === 'accepted');
      const customer = person(people.get(r.customerId), !(isOwner || viewer.isAdmin || accepted));
      return map.partRequest(r, customer, countMap.get(r.id) ?? 0, viewer.asBusinessId ? (myOffers.get(r.id) ?? null) : undefined);
    });
  }

  async function reviewDtos(rows: ReviewRow[]): Promise<ReviewDto[]> {
    const people = await usersById(rows.map((r) => r.authorId));
    return rows.map((r) => map.review(r, people.get(r.authorId)?.name ?? null));
  }

  return {
    businessesById,
    usersById,
    compatByListing,
    businessExtras,
    listingDtos,
    listings,
    businessDtos,
    bookings,
    orders,
    offerDtos,
    requests,
    reviewDtos,
  };
}

export type Views = ReturnType<typeof createViews>;
