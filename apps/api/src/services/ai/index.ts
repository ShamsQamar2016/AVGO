import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import {
  addDays,
  CAR_MAKES,
  CAR_YEAR_MAX,
  CAR_YEAR_MIN,
  carLabel,
  findMake,
  findModel,
  findRegion,
  formatDateTime,
  isOpenAt,
  parseQuery,
  PART_CATEGORY_SLUGS,
  REGION_SLUGS,
  SERVICE_CATEGORY_SLUGS,
  tashkentDate,
  tashkentTime,
  tashkentToUtc,
  weekdayOf,
  aiChatSchema,
  aiIdentifySchema,
  aiListingDraftSchema,
  aiSearchSchema,
  type AiCard,
  type AiChatResponse,
  type AiSearchResponse,
  type AiStatusDto,
  type BusinessDto,
  type CompatDto,
  type IdentifyResultDto,
  type ListingDraftDto,
  type ListingDto,
  type PartRequestDto,
  type PriceStatsDto,
} from '@avgo/shared';
import { and, asc, count, desc, eq, gt, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import { z } from 'zod';
import type { Config } from '../../config';
import type { Db } from '../../db';
import { aiUsage, bookings, businesses, listings, media, partRequests, serviceOfferings, vehicles } from '../../db/schema';
import type { UserRow } from '../../lib/auth';
import type { BusinessRow } from '../../lib/dto';
import { AppError } from '../../lib/errors';
import type { Catalog, ListingSearch } from '../catalog';
import type { Storage } from '../storage';
import type { Views } from '../views';
import {
  AiFailedError,
  AiRefusedError,
  ClaudeModel,
  isAnthropicError,
  type AiModel,
  type AiUsage,
  type BetaContentBlockParam,
  type BetaMessageParam,
  type RunnableTool,
} from './model';
import { CHAT_SYSTEM, IDENTIFY_SYSTEM, LANGUAGE_NAMES, LISTING_DRAFT_SYSTEM, SEARCH_SYSTEM } from './prompts';

export type { AiModel } from './model';

const MAKE_SLUGS = CAR_MAKES.map((m) => m.slug) as [string, ...string[]];
const MAX_CARDS = 6;

/* ------------------------------ output schemas ------------------------------ */

const draftSchema = z.object({
  title: z.string(),
  description: z.string(),
  categorySlug: z.enum(PART_CATEGORY_SLUGS),
  condition: z.enum(['new', 'used', 'refurbished']),
  brand: z.string().nullable(),
  oemNumber: z.string().nullable(),
  isUniversal: z.boolean(),
  compat: z.array(
    z.object({
      makeSlug: z.enum(MAKE_SLUGS),
      modelSlug: z.string().nullable(),
      yearFrom: z.number().int().nullable(),
      yearTo: z.number().int().nullable(),
    }),
  ),
  confidence: z.enum(['high', 'medium', 'low']),
  notes: z.string().nullable(),
  searchQuery: z.string(),
});

const identifySchema = z.object({
  kind: z.enum(['part', 'problem', 'warning_light', 'other']),
  summary: z.string(),
  partName: z.string().nullable(),
  partCategory: z.enum(PART_CATEGORY_SLUGS).nullable(),
  serviceCategory: z.enum(SERVICE_CATEGORY_SLUGS).nullable(),
  urgency: z.enum(['low', 'medium', 'high']),
  advice: z.array(z.string()),
  searchQuery: z.string().nullable(),
});

const searchSchema = z.object({
  kind: z.enum(['parts', 'services']),
  q: z.string().nullable(),
  partCategory: z.enum(PART_CATEGORY_SLUGS).nullable(),
  serviceCategory: z.enum(SERVICE_CATEGORY_SLUGS).nullable(),
  makeSlug: z.enum(MAKE_SLUGS).nullable(),
  modelSlug: z.string().nullable(),
  year: z.number().int().nullable(),
  regionSlug: z.enum(REGION_SLUGS).nullable(),
  condition: z.enum(['new', 'used']).nullable(),
  maxPrice: z.number().int().nullable(),
});

/* --------------------------------- helpers -------------------------------- */

const validYear = (y: number | null | undefined) => (y != null && y >= CAR_YEAR_MIN && y <= CAR_YEAR_MAX ? y : null);

/** Keeps compatibility rows that name a known make; unknown model slugs become "whole make". */
export function cleanCompat(list: Array<{ makeSlug: string; modelSlug: string | null; yearFrom: number | null; yearTo: number | null }>): CompatDto[] {
  const out: CompatDto[] = [];
  const seen = new Set<string>();
  for (const c of list) {
    if (!findMake(c.makeSlug) || c.makeSlug === 'other') continue;
    const modelSlug = c.modelSlug && findModel(c.makeSlug, c.modelSlug) ? c.modelSlug : null;
    let yearFrom = validYear(c.yearFrom);
    let yearTo = validYear(c.yearTo);
    if (yearFrom != null && yearTo != null && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
    const key = `${c.makeSlug}|${modelSlug}|${yearFrom}|${yearTo}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ makeSlug: c.makeSlug, modelSlug, yearFrom, yearTo });
  }
  return out.slice(0, 30);
}

/** Search filters from the heuristic parser, used without AI and as the AI fallback. */
export function rulesSearch(q: string): AiSearchResponse {
  const p = parseQuery(q);
  return {
    kind: p.kind ?? (p.serviceCategory && !p.partCategory ? 'services' : 'parts'),
    q: p.rest || null,
    partCategory: p.partCategory ?? null,
    serviceCategory: p.serviceCategory ?? null,
    makeSlug: p.makeSlug ?? null,
    modelSlug: p.modelSlug ?? null,
    year: p.year ?? null,
    regionSlug: null,
    condition: null,
    maxPrice: null,
    source: 'rules',
  };
}

const compactListing = (l: ListingDto) => ({
  id: l.id,
  title: l.title,
  price: l.price,
  negotiable: l.isNegotiable,
  condition: l.condition,
  inStock: l.stock,
  seller: l.business.name,
  sellerRating: l.business.ratingCount ? l.business.ratingAvg : null,
  verifiedSeller: l.business.isVerified,
  region: findRegion(l.business.regionSlug)?.name.uz ?? l.business.regionSlug,
  fits: l.isUniversal ? 'universal' : l.compat.map((c) => carLabel(c.makeSlug, c.modelSlug)).join(', ') || null,
});

const compactBusiness = (b: BusinessDto) => ({
  id: b.id,
  name: b.name,
  rating: b.ratingCount ? b.ratingAvg : null,
  reviews: b.ratingCount,
  verified: b.isVerified,
  address: b.address,
  region: findRegion(b.regionSlug)?.name.uz ?? b.regionSlug,
  distanceKm: b.distanceKm,
  services: b.serviceCategories,
  priceFrom: b.minPrice,
  openNow: isOpenAt(b.workingHours),
  sellsParts: b.sellsParts,
});

const compactRequest = (r: PartRequestDto) => ({
  id: r.id,
  title: r.title,
  car: r.carLabel || null,
  category: r.categorySlug,
  offers: r.offersCount,
  postedAt: r.createdAt.slice(0, 10),
  alreadyOffered: !!r.myOffer,
});

export type DraftInput = z.output<typeof aiListingDraftSchema>;
export type IdentifyInput = z.output<typeof aiIdentifySchema>;
export type ChatInput = z.output<typeof aiChatSchema>;
export type SearchInput = z.output<typeof aiSearchSchema>;

export interface AiService {
  status(): AiStatusDto;
  listingDraft(user: UserRow, input: DraftInput): Promise<ListingDraftDto>;
  identify(user: UserRow, input: IdentifyInput): Promise<IdentifyResultDto>;
  chat(user: UserRow, input: ChatInput): Promise<AiChatResponse>;
  search(user: UserRow | null, input: SearchInput): Promise<AiSearchResponse>;
}

export interface AiDeps {
  config: Config;
  db: Db;
  log: FastifyBaseLogger;
  catalog: Catalog;
  views: Views;
  storage: Storage;
  /** Overrides the model (tests); null disables AI. */
  model?: AiModel | null;
}

export function createAiService(deps: AiDeps): AiService {
  const { config, db, log, catalog, views, storage } = deps;
  const model: AiModel | null =
    deps.model !== undefined ? deps.model : config.ai.enabled ? new ClaudeModel(config.ai.apiKey, config.ai.model) : null;

  async function record(userId: string | null, feature: string, usage: AiUsage | undefined, ok: boolean, error?: string) {
    await db
      .insert(aiUsage)
      .values({
        userId,
        feature,
        model: usage?.model ?? model?.model ?? config.ai.model,
        inputTokens: usage?.inputTokens ?? 0,
        outputTokens: usage?.outputTokens ?? 0,
        cacheReadTokens: usage?.cacheReadTokens ?? 0,
        cacheWriteTokens: usage?.cacheWriteTokens ?? 0,
        ok,
        error: error?.slice(0, 500) ?? null,
      })
      .catch((err: unknown) => log.warn({ err }, 'AI usage log failed'));
  }

  async function withinLimit(userId: string): Promise<boolean> {
    const [row] = await db
      .select({ n: count() })
      .from(aiUsage)
      .where(and(eq(aiUsage.userId, userId), gt(aiUsage.createdAt, new Date(Date.now() - 3600_000))));
    return (row?.n ?? 0) < config.ai.hourlyLimit;
  }

  async function guard(userId: string): Promise<AiModel> {
    if (!model) throw new AppError(503, 'AI_DISABLED', 'AI is not configured');
    if (!(await withinLimit(userId))) throw new AppError(429, 'AI_LIMIT', 'Hourly AI limit reached');
    return model;
  }

  /** Runs one AI feature: logs usage and turns model errors into API errors. */
  async function run<T>(userId: string | null, feature: string, fn: () => Promise<{ data: T; usage: AiUsage }>): Promise<T> {
    try {
      const { data, usage } = await fn();
      await record(userId, feature, usage, true);
      return data;
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err instanceof AiRefusedError) {
        await record(userId, feature, err.usage, false, 'refusal');
        throw new AppError(422, 'AI_REFUSED', 'The AI declined this request');
      }
      if (err instanceof AiFailedError) {
        log.warn({ feature, err: err.message }, 'AI returned no usable output');
        await record(userId, feature, err.usage, false, err.message);
      } else if (isAnthropicError(err)) {
        log.error({ feature, status: err.status, message: err.message }, 'Claude API error');
        await record(userId, feature, undefined, false, `api_error ${err.status ?? ''}: ${err.message}`);
      } else {
        log.error({ feature, err }, 'AI call failed');
        await record(userId, feature, undefined, false, err instanceof Error ? err.message : String(err));
      }
      throw new AppError(502, 'AI_FAILED', 'AI request failed');
    }
  }

  /** The user's uploaded photos as image blocks (stored as WebP by the storage service). */
  async function imageBlocks(userId: string, ids: string[]): Promise<BetaContentBlockParam[]> {
    if (!ids.length) return [];
    const rows = await db
      .select()
      .from(media)
      .where(and(inArray(media.id, ids), eq(media.ownerId, userId)));
    if (rows.length !== new Set(ids).size) throw new AppError(400, 'UPLOAD_INVALID', 'Unknown image');
    const byId = new Map(rows.map((r) => [r.id, r]));
    return Promise.all(
      [...new Set(ids)].map(async (id) => ({
        type: 'image' as const,
        source: { type: 'base64' as const, media_type: 'image/webp' as const, data: (await storage.read(byId.get(id)!.path)).toString('base64') },
      })),
    );
  }

  async function bestPriceStats(query: Pick<ListingSearch, 'q' | 'category' | 'make' | 'model'>): Promise<PriceStatsDto | null> {
    const attempts: Array<Pick<ListingSearch, 'q' | 'category' | 'make' | 'model'>> = [
      query,
      { category: query.category, make: query.make, model: query.model },
      { q: query.q },
      { category: query.category },
    ];
    let last: PriceStatsDto | null = null;
    for (const attempt of attempts) {
      if (!attempt.q && !attempt.category) continue;
      last = await catalog.priceStats(attempt);
      if (last.count >= 3) return last;
    }
    return last && last.count > 0 ? last : null;
  }

  /** Listing search that falls back from a strict compatibility filter to the car's name in the text. */
  async function searchPartsLenient(params: ListingSearch) {
    const first = await catalog.searchListings(params);
    if (first.items.length || !params.make) return first;
    const carName = carLabel(params.make, params.model);
    return catalog.searchListings({ ...params, make: undefined, model: undefined, q: [params.q, carName].filter(Boolean).join(' ') });
  }

  /* ------------------------------- listing draft ------------------------------ */

  async function listingDraft(user: UserRow, input: DraftInput): Promise<ListingDraftDto> {
    const m = await guard(user.id);
    const images = await imageBlocks(user.id, input.mediaIds);
    const text = [
      `Write title, description and notes in ${LANGUAGE_NAMES[input.lang]}.`,
      input.hint ? `Seller's hint: ${input.hint}` : 'The seller gave no hint.',
    ].join('\n');
    const draft = await run(user.id, 'listing_draft', () =>
      m.structured({ system: LISTING_DRAFT_SYSTEM, content: [...images, { type: 'text', text }], schema: draftSchema, effort: 'medium' }),
    );
    const compat = draft.isUniversal ? [] : cleanCompat(draft.compat);
    const priceStats = await bestPriceStats({
      q: draft.searchQuery,
      category: draft.categorySlug,
      make: compat[0]?.makeSlug,
      model: compat[0]?.modelSlug ?? undefined,
    });
    return {
      title: draft.title.trim().slice(0, 120),
      description: draft.description.trim().slice(0, 3000),
      categorySlug: draft.categorySlug,
      condition: draft.condition,
      brand: draft.brand?.trim().slice(0, 60) || null,
      oemNumber: draft.oemNumber?.trim().slice(0, 60) || null,
      isUniversal: draft.isUniversal,
      compat,
      confidence: draft.confidence,
      notes: draft.notes?.trim() || null,
      priceStats,
    };
  }

  /* --------------------------------- identify -------------------------------- */

  async function identify(user: UserRow, input: IdentifyInput): Promise<IdentifyResultDto> {
    const m = await guard(user.id);
    const images = await imageBlocks(user.id, input.mediaIds);

    let car: { label: string; make?: string; model?: string; year?: number } | null = null;
    if (input.vehicleId) {
      const [v] = await db
        .select()
        .from(vehicles)
        .where(and(eq(vehicles.id, input.vehicleId), eq(vehicles.userId, user.id)));
      if (v) car = { label: carLabel(v.makeSlug, v.modelSlug, v.year) || v.makeSlug, make: v.makeSlug, model: v.modelSlug ?? undefined, year: v.year ?? undefined };
    } else if (input.vehicleLabel) {
      const p = parseQuery(input.vehicleLabel);
      car = { label: input.vehicleLabel, make: p.makeSlug, model: p.modelSlug, year: p.year };
    }

    const text = [
      `Answer in ${LANGUAGE_NAMES[input.lang]}.`,
      car ? `The user's car: ${car.label}.` : 'The user did not say which car.',
      input.text ? `The user's description:\n${input.text}` : 'No description; work from the photos.',
    ].join('\n');
    const result = await run(user.id, 'identify', () =>
      m.structured({ system: IDENTIFY_SYSTEM, content: [...images, { type: 'text', text }], schema: identifySchema, effort: 'medium' }),
    );

    let parts: ListingDto[] = [];
    if (result.searchQuery || result.partCategory) {
      const carWords = car?.make ? carLabel(car.make, car.model) : '';
      let found = await catalog.searchListings({
        q: [result.searchQuery, carWords].filter(Boolean).join(' ') || undefined,
        category: result.searchQuery ? undefined : (result.partCategory ?? undefined),
        region: input.regionSlug,
        pageSize: 6,
      });
      if (!found.items.length && result.partCategory) {
        found = await catalog.searchListings({ category: result.partCategory, q: carWords || undefined, pageSize: 6 });
      }
      parts = found.items;
    }
    let services: BusinessDto[] = [];
    if (result.serviceCategory) {
      let found = await catalog.searchBusinesses({ kind: 'services', category: result.serviceCategory, region: input.regionSlug, pageSize: 5 });
      if (!found.items.length && input.regionSlug) {
        found = await catalog.searchBusinesses({ kind: 'services', category: result.serviceCategory, pageSize: 5 });
      }
      services = found.items;
    }
    return {
      kind: result.kind,
      summary: result.summary.trim(),
      partName: result.partName?.trim() || null,
      partCategory: result.partCategory,
      serviceCategory: result.serviceCategory,
      urgency: result.urgency,
      advice: result.advice.map((a) => a.trim()).filter(Boolean).slice(0, 5),
      searchQuery: result.searchQuery?.trim() || null,
      parts,
      services,
    };
  }

  /* ----------------------------------- chat ---------------------------------- */

  function buildTools(opts: {
    mode: ChatInput['mode'];
    user: UserRow;
    business: BusinessRow | null;
    region: string | undefined;
    point: { lat: number; lng: number } | null;
    cards: AiCard[];
  }): RunnableTool[] {
    const { business, region, point, cards } = opts;
    const seen = new Set<string>();
    const addCard = (card: AiCard) => {
      const id = card.type === 'listing' ? card.listing.id : card.type === 'business' ? card.business.id : card.request.id;
      if (seen.has(id) || cards.length >= MAX_CARDS) return;
      seen.add(id);
      cards.push(card);
    };
    const safe = (fn: () => Promise<unknown>) => async () => {
      try {
        return JSON.stringify(await fn());
      } catch (err) {
        log.warn({ err }, 'AI tool failed');
        return JSON.stringify({ error: 'The search failed; tell the user to try again.' });
      }
    };

    const searchParts = betaZodTool({
      name: 'search_parts',
      description:
        'Search active part listings on AVGO. Returns up to 5 matches (price in so\'m, condition, seller, which cars it fits). Put part words in query as sellers write them; use catalog slugs for the filters.',
      inputSchema: z.object({
        query: z.string().describe('Part words, e.g. "kolodka old", "amortizator", "масляный фильтр"'),
        category: z.enum(PART_CATEGORY_SLUGS).optional(),
        make: z.enum(MAKE_SLUGS).optional().describe('Car make slug'),
        model: z.string().optional().describe('Car model slug of that make'),
        year: z.number().int().optional(),
        condition: z.enum(['new', 'used', 'refurbished']).optional(),
        maxPrice: z.number().int().optional().describe("Upper price limit in so'm"),
        region: z.enum(REGION_SLUGS).optional().describe('Region slug; omit to search everywhere'),
      }),
      run: (input) =>
        safe(async () => {
          const result = await searchPartsLenient({
            q: input.query,
            category: input.category,
            make: input.make,
            model: input.make ? input.model : undefined,
            year: input.year,
            condition: input.condition,
            priceMax: input.maxPrice,
            region: input.region,
            pageSize: 5,
          });
          result.items.slice(0, 3).forEach((listing) => addCard({ type: 'listing', listing }));
          return { total: result.total, items: result.items.map(compactListing) };
        })(),
    });

    const searchServices = betaZodTool({
      name: 'search_services',
      description:
        'Search car services and workshops on AVGO. Returns up to 5 with rating, address, distance (when the user shared location), starting price and whether open now.',
      inputSchema: z.object({
        query: z.string().optional().describe('Service words or a workshop name, e.g. "shinomontaj", "razval"'),
        category: z.enum(SERVICE_CATEGORY_SLUGS).optional(),
        region: z.enum(REGION_SLUGS).optional().describe("Region slug; defaults to the user's region"),
        nearMe: z.boolean().optional().describe('Sort by distance from the user (only when location is shared)'),
      }),
      run: (input) =>
        safe(async () => {
          const useDistance = !!input.nearMe && !!point;
          const result = await catalog.searchBusinesses({
            q: input.query,
            category: input.category,
            kind: 'services',
            region: input.region ?? (useDistance ? undefined : region),
            lat: point?.lat,
            lng: point?.lng,
            sort: useDistance ? 'distance' : 'rating',
            pageSize: 5,
          });
          result.items.slice(0, 3).forEach((b) => addCard({ type: 'business', business: b }));
          return { total: result.total, items: result.items.map(compactBusiness) };
        })(),
    });

    const priceStats = betaZodTool({
      name: 'price_stats',
      description: "Price statistics (count, min, median, max in so'm) of active part listings on AVGO matching the filters.",
      inputSchema: z.object({
        query: z.string().optional().describe('Part words'),
        category: z.enum(PART_CATEGORY_SLUGS).optional(),
        make: z.enum(MAKE_SLUGS).optional(),
        model: z.string().optional(),
      }),
      run: (input) =>
        safe(() => catalog.priceStats({ q: input.query, category: input.category, make: input.make, model: input.make ? input.model : undefined }))(),
    });

    const tools: RunnableTool[] = [searchParts, searchServices, priceStats];
    const noBusiness = { error: 'The user has no business of this kind on AVGO yet. Suggest creating one in the app.' };

    if (opts.mode === 'seller') {
      tools.push(
        betaZodTool({
          name: 'business_overview',
          description: "The seller's business on AVGO: active listings, total views, the five most viewed listings, and open part requests in its region.",
          inputSchema: z.object({}),
          run: () =>
            safe(async () => {
              if (!business) return noBusiness;
              const [agg, top, open] = await Promise.all([
                db
                  .select({ n: count(), views: sql<number>`coalesce(sum(${listings.views}), 0)::int` })
                  .from(listings)
                  .where(and(eq(listings.businessId, business.id), eq(listings.status, 'active'))),
                db
                  .select({ title: listings.title, price: listings.price, views: listings.views, stock: listings.stock })
                  .from(listings)
                  .where(and(eq(listings.businessId, business.id), eq(listings.status, 'active')))
                  .orderBy(desc(listings.views))
                  .limit(5),
                db
                  .select({ n: count() })
                  .from(partRequests)
                  .where(
                    and(
                      eq(partRequests.regionSlug, business.regionSlug),
                      eq(partRequests.status, 'open'),
                      gt(partRequests.expiresAt, new Date()),
                      ne(partRequests.customerId, business.ownerId),
                    ),
                  ),
              ]);
              return {
                business: business.name,
                rating: business.ratingCount ? business.ratingAvg : null,
                activeListings: agg[0]?.n ?? 0,
                totalViews: Number(agg[0]?.views ?? 0),
                mostViewed: top,
                openRequestsInRegion: open[0]?.n ?? 0,
              };
            })(),
        }),
        betaZodTool({
          name: 'open_requests',
          description: "Open part requests from drivers in the seller's region (newest first, up to 8): what they need and for which car.",
          inputSchema: z.object({}),
          run: () =>
            safe(async () => {
              if (!business) return noBusiness;
              const rows = await db
                .select()
                .from(partRequests)
                .where(
                  and(
                    eq(partRequests.regionSlug, business.regionSlug),
                    eq(partRequests.status, 'open'),
                    gt(partRequests.expiresAt, new Date()),
                    ne(partRequests.customerId, business.ownerId),
                  ),
                )
                .orderBy(desc(partRequests.createdAt))
                .limit(8);
              const items = await views.requests(rows, { userId: opts.user.id, asBusinessId: business.id, ownBusinessIds: [business.id] });
              items.slice(0, 3).forEach((request) => addCard({ type: 'request', request }));
              return { items: items.map(compactRequest) };
            })(),
        }),
      );
    }

    if (opts.mode === 'service') {
      tools.push(
        betaZodTool({
          name: 'my_bookings',
          description: "The service's bookings that are pending or confirmed between two dates (Tashkent time, inclusive). Defaults to today through 7 days ahead.",
          inputSchema: z.object({
            from: z.string().optional().describe('YYYY-MM-DD'),
            to: z.string().optional().describe('YYYY-MM-DD'),
          }),
          run: (input) =>
            safe(async () => {
              if (!business) return noBusiness;
              const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
              const from = isDate(input.from) ? input.from! : tashkentDate();
              const to = isDate(input.to) ? input.to! : addDays(from, 7);
              const rows = await db
                .select()
                .from(bookings)
                .where(
                  and(
                    eq(bookings.businessId, business.id),
                    inArray(bookings.status, ['pending', 'confirmed']),
                    gte(bookings.startsAt, tashkentToUtc(from, '00:00')),
                    lt(bookings.startsAt, tashkentToUtc(addDays(to, 1), '00:00')),
                  ),
                )
                .orderBy(asc(bookings.startsAt))
                .limit(30);
              const dtos = await views.bookings(rows, null);
              return {
                from,
                to,
                // No customer names or phones: they stay in the app, not with the model provider.
                items: dtos.map((b) => ({
                  time: formatDateTime(b.startsAt, 'uz'),
                  service: b.offering?.name ?? null,
                  car: b.vehicleLabel,
                  status: b.status,
                  note: b.customerNote,
                })),
              };
            })(),
        }),
        betaZodTool({
          name: 'service_prices',
          description: "Prices that services on AVGO list for a service category (in so'm): count, lowest, median and highest starting price.",
          inputSchema: z.object({
            category: z.enum(SERVICE_CATEGORY_SLUGS),
            region: z.enum(REGION_SLUGS).optional().describe("Defaults to the business's region"),
          }),
          run: (input) =>
            safe(async () => {
              const regionSlug = input.region ?? region;
              const conds = [
                eq(serviceOfferings.categorySlug, input.category),
                eq(serviceOfferings.isActive, true),
                eq(businesses.status, 'active'),
                sql`${serviceOfferings.priceFrom} > 0`,
              ];
              if (regionSlug) conds.push(eq(businesses.regionSlug, regionSlug));
              const [row] = await db
                .select({
                  n: count(),
                  min: sql<number | null>`min(${serviceOfferings.priceFrom})`,
                  median: sql<number | null>`percentile_cont(0.5) within group (order by ${serviceOfferings.priceFrom})`,
                  max: sql<number | null>`max(${serviceOfferings.priceFrom})`,
                })
                .from(serviceOfferings)
                .innerJoin(businesses, eq(serviceOfferings.businessId, businesses.id))
                .where(and(...conds));
              const num = (v: unknown) => (v == null ? null : Math.round(Number(v)));
              return { category: input.category, region: regionSlug ?? 'all', count: row?.n ?? 0, min: num(row?.min), median: num(row?.median), max: num(row?.max) };
            })(),
        }),
      );
    }
    return tools;
  }

  async function chat(user: UserRow, input: ChatInput): Promise<AiChatResponse> {
    const m = await guard(user.id);
    const mode = input.mode;

    let business: BusinessRow | null = null;
    if (mode !== 'customer') {
      const owned = await db
        .select()
        .from(businesses)
        .where(input.businessId ? and(eq(businesses.id, input.businessId), eq(businesses.ownerId, user.id)) : eq(businesses.ownerId, user.id))
        .orderBy(asc(businesses.createdAt));
      business = owned.find((b) => (mode === 'seller' ? b.sellsParts : b.providesServices)) ?? owned[0] ?? null;
    }
    const cars = await db.select().from(vehicles).where(eq(vehicles.userId, user.id)).orderBy(asc(vehicles.createdAt)).limit(5);
    const region = input.regionSlug ?? business?.regionSlug;
    const point = input.lat != null && input.lng != null ? { lat: input.lat, lng: input.lng } : null;

    const now = new Date();
    const today = tashkentDate(now);
    const context = [
      'App context (from the AVGO app, not typed by the user):',
      `- Interface language: ${LANGUAGE_NAMES[input.lang]}`,
      `- Now in Tashkent: ${today} ${tashkentTime(now)} (${weekdayOf(today)})`,
      `- User's region: ${region ? `${findRegion(region)?.name.uz ?? region} (${region})` : 'unknown'}`,
      `- User's location: ${point ? 'shared, services can be sorted by distance' : 'not shared'}`,
      `- User's cars: ${cars.length ? cars.map((c) => carLabel(c.makeSlug, c.modelSlug, c.year) || c.makeSlug).join('; ') : 'none saved'}`,
      ...(mode !== 'customer'
        ? [
            business
              ? `- User's business: "${business.name}" (${[business.sellsParts && 'sells parts', business.providesServices && 'provides services'].filter(Boolean).join(', ')}), region ${business.regionSlug}`
              : '- User has no business of this kind on AVGO yet',
          ]
        : []),
    ].join('\n');

    // The API needs the conversation to start with a user turn.
    const history = input.messages.slice(input.messages.findIndex((msg) => msg.role === 'user'));
    const messages: BetaMessageParam[] = [
      ...history.map((msg) => ({ role: msg.role, content: msg.content })),
      { role: 'system', content: context },
    ];
    const cards: AiCard[] = [];
    const tools = buildTools({ mode, user, business, region, point, cards });
    const reply = await run(user.id, `chat_${mode}`, async () => {
      const { text, usage } = await m.chat({ system: CHAT_SYSTEM[mode], messages, tools, effort: 'low', maxIterations: 5 });
      return { data: text, usage };
    });
    return { reply, cards };
  }

  /* ---------------------------------- search --------------------------------- */

  async function search(user: UserRow | null, input: SearchInput): Promise<AiSearchResponse> {
    const rules = rulesSearch(input.q);
    const words = input.q.trim().split(/\s+/).length;
    if (!model || (words < 3 && rules.kind && (rules.partCategory || rules.serviceCategory || rules.q))) return rules;
    if (user && !(await withinLimit(user.id))) return rules;
    try {
      const out = await run(user?.id ?? null, 'search', () =>
        model.structured({ system: SEARCH_SYSTEM, content: `Search query: ${input.q}`, schema: searchSchema, effort: 'low', maxTokens: 4000 }),
      );
      const make = out.makeSlug && findMake(out.makeSlug) && out.makeSlug !== 'other' ? out.makeSlug : null;
      return {
        kind: out.kind,
        q: out.q?.trim() || null,
        partCategory: out.partCategory,
        serviceCategory: out.serviceCategory,
        makeSlug: make,
        modelSlug: make && out.modelSlug && findModel(make, out.modelSlug) ? out.modelSlug : null,
        year: validYear(out.year),
        regionSlug: out.regionSlug,
        condition: out.condition,
        maxPrice: out.maxPrice && out.maxPrice > 0 ? out.maxPrice : null,
        source: 'ai',
      };
    } catch (err) {
      if (err instanceof AppError && err.code === 'AI_REFUSED') return rules;
      log.warn({ err }, 'AI search failed; using rules');
      return rules;
    }
  }

  return {
    status: () => ({ enabled: !!model, model: model ? model.model : null }),
    listingDraft,
    identify,
    chat,
    search,
  };
}
