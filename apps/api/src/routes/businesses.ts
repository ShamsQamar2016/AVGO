import { randomBytes } from 'node:crypto';
import {
  addDays,
  businessCreateSchema,
  businessQuerySchema,
  businessUpdateSchema,
  cyrillicToLatin,
  offeringSchema,
  offeringUpdateSchema,
  paginationSchema,
  reviewCreateSchema,
  reviewReplySchema,
  slotsQuerySchema,
  slugify,
  tashkentDate,
  tashkentToUtc,
  type BusinessStatsDto,
  type SlotDto,
} from '@garago/shared';
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lt, ne, sql, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import type { DbOrTx } from '../db';
import { bookings, businesses, listings, orders, partRequests, reviews, serviceOfferings } from '../db/schema';
import { requireUser } from '../lib/auth';
import { paginated } from '../lib/dto';
import { AppError, badRequest, forbidden, notFound, parse } from '../lib/errors';
import { businessSearchText } from '../lib/search';
import { DEFAULT_DURATION_MIN, daySlots, isBookableDate, isFarEnough, overlapCount } from '../lib/slots';
import { idParam, isUuid, ownedBusiness, pageOf, resolveMedia, resolveMediaKeeping } from './helpers';

const MAX_BUSINESSES_PER_USER = 5;
const MAX_OFFERINGS = 60;

const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const pointSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});
const listingStatus = z.enum(['draft', 'active', 'sold', 'archived', 'blocked']);
const ownerListingsQuery = paginationSchema.extend({ status: listingStatus.optional() });
const ownerBookingsQuery = paginationSchema.extend({
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']).optional(),
  from: localDate.optional(),
  to: localDate.optional(),
});
const ownerOrdersQuery = paginationSchema.extend({
  status: z.enum(['new', 'confirmed', 'ready', 'completed', 'cancelled']).optional(),
});

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Recomputes the cached rating of a business from its reviews. */
export async function recomputeRating(tx: DbOrTx, businessId: string): Promise<void> {
  await tx
    .update(businesses)
    .set({
      ratingAvg: sql`coalesce((select avg(${reviews.rating})::real from ${reviews} where ${reviews.businessId} = ${businessId}), 0)`,
      ratingCount: sql`(select count(*)::int from ${reviews} where ${reviews.businessId} = ${businessId})`,
    })
    .where(eq(businesses.id, businessId));
}

/** Rebuilds the search text of a business (name, address, services). */
export async function refreshBusinessSearch(tx: DbOrTx, businessId: string): Promise<void> {
  const [biz] = await tx.select().from(businesses).where(eq(businesses.id, businessId));
  if (!biz) return;
  const offerings = await tx
    .select()
    .from(serviceOfferings)
    .where(and(eq(serviceOfferings.businessId, businessId), eq(serviceOfferings.isActive, true)));
  await tx
    .update(businesses)
    .set({ searchText: businessSearchText({ ...biz, offerings }) })
    .where(eq(businesses.id, businessId));
}

export function businessRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, map, views, catalog, notify } = ctx;

  async function uniqueSlug(name: string): Promise<string> {
    let base = slugify(cyrillicToLatin(name).replace(/['ʻʼ`’‘]/g, '')).slice(0, 50).replace(/-+$/, '');
    if (base.length < 3) base = `garago-${base || 'biznes'}`.replace(/-+$/, '');
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const [taken] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.slug, candidate));
      if (!taken) return candidate;
    }
    return `${base}-${randomBytes(4).toString('hex')}`;
  }

  async function businessDto(row: typeof businesses.$inferSelect, includeOwner: boolean) {
    const [dto] = await views.businessDtos([row], { includeOwner });
    return dto!;
  }

  /* --------------------------------- browse --------------------------------- */

  app.get('/businesses', async (request) => catalog.searchBusinesses(parse(businessQuerySchema, request.query)));

  // `:id` also accepts the business slug.
  app.get('/businesses/:id', async (request) => {
    const key = String((request.params as { id: string }).id).toLowerCase();
    const [row] = await db
      .select()
      .from(businesses)
      .where(isUuid(key) ? eq(businesses.id, key) : eq(businesses.slug, key));
    if (!row) throw notFound('Business');
    const viewer = request.authUser;
    const canManage = !!viewer && (viewer.id === row.ownerId || viewer.isAdmin);
    if (row.status !== 'active' && !canManage) throw notFound('Business');

    const point = parse(pointSchema, request.query);
    const offeringWhere = canManage
      ? eq(serviceOfferings.businessId, row.id)
      : and(eq(serviceOfferings.businessId, row.id), eq(serviceOfferings.isActive, true));
    const [offeringRows, reviewRows, listingCount] = await Promise.all([
      db.select().from(serviceOfferings).where(offeringWhere).orderBy(asc(serviceOfferings.categorySlug), asc(serviceOfferings.name)),
      db.select().from(reviews).where(eq(reviews.businessId, row.id)).orderBy(desc(reviews.createdAt)).limit(10),
      db
        .select({ n: count() })
        .from(listings)
        .where(and(eq(listings.businessId, row.id), eq(listings.status, 'active'))),
    ]);
    const distance = point.lat != null && point.lng != null ? haversineKm(point.lat, point.lng, row.lat, row.lng) : null;
    const [dto] = await views.businessDtos([row], { includeOwner: canManage, distances: new Map([[row.id, distance]]) });
    return {
      ...dto!,
      offerings: offeringRows.map(map.offering),
      reviews: await views.reviewDtos(reviewRows),
      listingsCount: listingCount[0]?.n ?? 0,
    };
  });

  /* --------------------------------- manage --------------------------------- */

  app.post('/businesses', async (request, reply) => {
    const user = requireUser(request);
    const input = parse(businessCreateSchema, request.body);
    const [{ n }] = (await db.select({ n: count() }).from(businesses).where(eq(businesses.ownerId, user.id))) as [{ n: number }];
    if (n >= MAX_BUSINESSES_PER_USER && !user.isAdmin) {
      throw new AppError(400, 'LIMIT_REACHED', 'Too many businesses', { max: MAX_BUSINESSES_PER_USER });
    }
    const logo = input.logoMediaId ? ((await resolveMedia(ctx, user.id, [input.logoMediaId]))[0] ?? null) : null;
    const photos = await resolveMedia(ctx, user.id, input.photoMediaIds);
    const fields = {
      name: input.name,
      description: input.description ?? null,
      sellsParts: input.sellsParts,
      providesServices: input.providesServices,
      phone: input.phone,
      telegram: input.telegram ?? null,
      address: input.address,
      regionSlug: input.regionSlug,
      district: input.district ?? null,
      lat: input.lat,
      lng: input.lng,
      workingHours: input.workingHours,
      bays: input.bays,
    };
    const [row] = await db
      .insert(businesses)
      .values({
        ...fields,
        ownerId: user.id,
        slug: await uniqueSlug(input.name),
        logo,
        photos,
        searchText: businessSearchText({ ...fields, offerings: [] }),
      })
      .returning();
    reply.status(201);
    return businessDto(row!, true);
  });

  app.patch('/businesses/:id', async (request) => {
    const id = idParam(request);
    const { user, business } = await ownedBusiness(ctx, request, id);
    const input = parse(businessUpdateSchema, request.body);
    const sellsParts = input.sellsParts ?? business.sellsParts;
    const providesServices = input.providesServices ?? business.providesServices;
    if (!sellsParts && !providesServices) throw badRequest('VALIDATION', 'Choose at least one activity');

    const patch: Partial<typeof businesses.$inferInsert> = {};
    const simple = ['name', 'sellsParts', 'providesServices', 'phone', 'address', 'regionSlug', 'lat', 'lng', 'workingHours', 'bays'] as const;
    for (const key of simple) {
      if (input[key] !== undefined) (patch as Record<string, unknown>)[key] = input[key];
    }
    if (input.description !== undefined) patch.description = input.description;
    if (input.district !== undefined) patch.district = input.district;
    if (input.telegram !== undefined) patch.telegram = input.telegram ?? null;
    if (input.logoMediaId !== undefined) {
      patch.logo = input.logoMediaId
        ? ((await resolveMediaKeeping(ctx, user.id, [input.logoMediaId], business.logo ? [business.logo] : []))[0] ?? null)
        : null;
    }
    if (input.photoMediaIds !== undefined) patch.photos = await resolveMediaKeeping(ctx, user.id, input.photoMediaIds, business.photos);

    const row = await db.transaction(async (tx) => {
      if (Object.keys(patch).length) await tx.update(businesses).set(patch).where(eq(businesses.id, id));
      await refreshBusinessSearch(tx, id);
      const [updated] = await tx.select().from(businesses).where(eq(businesses.id, id));
      return updated!;
    });
    return businessDto(row, true);
  });

  app.get('/businesses/:id/stats', async (request): Promise<BusinessStatsDto> => {
    const id = idParam(request);
    const { business } = await ownedBusiness(ctx, request, id);
    const today = tashkentDate();
    const dayStart = tashkentToUtc(today, '00:00');
    const dayEnd = tashkentToUtc(addDays(today, 1), '00:00');
    const [listingAgg, pending, todayCount, newOrders, openRequests] = await Promise.all([
      db
        .select({ n: count(), views: sql<number>`coalesce(sum(${listings.views}), 0)::int` })
        .from(listings)
        .where(and(eq(listings.businessId, id), eq(listings.status, 'active'))),
      db
        .select({ n: count() })
        .from(bookings)
        .where(and(eq(bookings.businessId, id), eq(bookings.status, 'pending'), gt(bookings.endsAt, new Date()))),
      db
        .select({ n: count() })
        .from(bookings)
        .where(
          and(
            eq(bookings.businessId, id),
            gte(bookings.startsAt, dayStart),
            lt(bookings.startsAt, dayEnd),
            inArray(bookings.status, ['pending', 'confirmed', 'completed']),
          ),
        ),
      db
        .select({ n: count() })
        .from(orders)
        .where(and(eq(orders.businessId, id), eq(orders.status, 'new'))),
      business.sellsParts
        ? db
            .select({ n: count() })
            .from(partRequests)
            .where(
              and(
                eq(partRequests.regionSlug, business.regionSlug),
                eq(partRequests.status, 'open'),
                gt(partRequests.expiresAt, new Date()),
                ne(partRequests.customerId, business.ownerId),
              ),
            )
        : Promise.resolve([{ n: 0 }]),
    ]);
    return {
      activeListings: listingAgg[0]?.n ?? 0,
      listingViews: Number(listingAgg[0]?.views ?? 0),
      pendingBookings: pending[0]?.n ?? 0,
      todayBookings: todayCount[0]?.n ?? 0,
      newOrders: newOrders[0]?.n ?? 0,
      openRequestsInRegion: openRequests[0]?.n ?? 0,
      ratingAvg: Math.round(business.ratingAvg * 10) / 10,
      ratingCount: business.ratingCount,
    };
  });

  /* ---------------------------------- slots --------------------------------- */

  app.get('/businesses/:id/slots', async (request): Promise<SlotDto[]> => {
    const id = idParam(request);
    const { date, offeringId } = parse(slotsQuerySchema, request.query);
    const [business] = await db.select().from(businesses).where(eq(businesses.id, id));
    if (!business || business.status !== 'active' || !business.providesServices) throw notFound('Business');
    let duration = DEFAULT_DURATION_MIN;
    if (offeringId) {
      const [offering] = await db
        .select()
        .from(serviceOfferings)
        .where(and(eq(serviceOfferings.id, offeringId), eq(serviceOfferings.businessId, id)));
      if (!offering) throw notFound('Service');
      duration = offering.durationMin;
    }
    if (!isBookableDate(date)) return [];
    const slots = daySlots(business.workingHours, date, duration);
    if (!slots.length) return [];
    const dayEnd = new Date(slots[slots.length - 1]!.endsAt);
    const existing = await db
      .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(
        and(
          eq(bookings.businessId, id),
          inArray(bookings.status, ['pending', 'confirmed']),
          lt(bookings.startsAt, dayEnd),
          gt(bookings.endsAt, slots[0]!.startsAt),
        ),
      );
    const now = new Date();
    return slots.map((s) => ({
      time: s.time,
      startsAt: s.startsAt.toISOString(),
      available: isFarEnough(s.startsAt, now) && overlapCount(existing, s.startsAt, s.endsAt) < business.bays,
    }));
  });

  /* -------------------------------- offerings ------------------------------- */

  app.post('/businesses/:id/offerings', async (request, reply) => {
    const id = idParam(request);
    await ownedBusiness(ctx, request, id);
    const input = parse(offeringSchema, request.body);
    const [{ n }] = (await db.select({ n: count() }).from(serviceOfferings).where(eq(serviceOfferings.businessId, id))) as [{ n: number }];
    if (n >= MAX_OFFERINGS) throw new AppError(400, 'LIMIT_REACHED', 'Too many services', { max: MAX_OFFERINGS });
    const row = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(serviceOfferings)
        .values({
          businessId: id,
          categorySlug: input.categorySlug,
          name: input.name,
          description: input.description ?? null,
          priceFrom: input.priceFrom ?? null,
          priceTo: input.priceTo ?? null,
          durationMin: input.durationMin,
          isActive: input.isActive,
        })
        .returning();
      // A business that adds a service provides services.
      await tx.update(businesses).set({ providesServices: true }).where(eq(businesses.id, id));
      await refreshBusinessSearch(tx, id);
      return created!;
    });
    reply.status(201);
    return map.offering(row);
  });

  app.patch('/businesses/:id/offerings/:offeringId', async (request) => {
    const id = idParam(request);
    const offeringId = idParam(request, 'offeringId');
    await ownedBusiness(ctx, request, id);
    const input = parse(offeringUpdateSchema, request.body);
    const [current] = await db
      .select()
      .from(serviceOfferings)
      .where(and(eq(serviceOfferings.id, offeringId), eq(serviceOfferings.businessId, id)));
    if (!current) throw notFound('Service');
    const priceFrom = input.priceFrom !== undefined ? input.priceFrom : current.priceFrom;
    const priceTo = input.priceTo !== undefined ? input.priceTo : current.priceTo;
    if (priceFrom != null && priceTo != null && priceTo < priceFrom) throw badRequest('VALIDATION', 'priceTo must be >= priceFrom');

    const patch: Partial<typeof serviceOfferings.$inferInsert> = {};
    if (input.categorySlug !== undefined) patch.categorySlug = input.categorySlug;
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (input.priceFrom !== undefined) patch.priceFrom = input.priceFrom ?? null;
    if (input.priceTo !== undefined) patch.priceTo = input.priceTo ?? null;
    if (input.durationMin !== undefined) patch.durationMin = input.durationMin;
    if (input.isActive !== undefined) patch.isActive = input.isActive;

    const row = await db.transaction(async (tx) => {
      const [updated] = Object.keys(patch).length
        ? await tx.update(serviceOfferings).set(patch).where(eq(serviceOfferings.id, offeringId)).returning()
        : [current];
      await refreshBusinessSearch(tx, id);
      return updated!;
    });
    return map.offering(row);
  });

  app.delete('/businesses/:id/offerings/:offeringId', async (request, reply) => {
    const id = idParam(request);
    const offeringId = idParam(request, 'offeringId');
    await ownedBusiness(ctx, request, id);
    await db.transaction(async (tx) => {
      const deleted = await tx
        .delete(serviceOfferings)
        .where(and(eq(serviceOfferings.id, offeringId), eq(serviceOfferings.businessId, id)))
        .returning({ id: serviceOfferings.id });
      if (!deleted.length) throw notFound('Service');
      await refreshBusinessSearch(tx, id);
    });
    return reply.status(204).send();
  });

  /* ------------------------- listings, bookings, orders ------------------------- */

  app.get('/businesses/:id/listings', async (request) => {
    const id = idParam(request);
    const q = parse(ownerListingsQuery, request.query);
    const [business] = await db.select().from(businesses).where(eq(businesses.id, id));
    if (!business) throw notFound('Business');
    const viewer = request.authUser;
    const canManage = !!viewer && (viewer.id === business.ownerId || viewer.isAdmin);
    if (!canManage) {
      if (business.status !== 'active') throw notFound('Business');
      return catalog.searchListings({ businessId: id, page: q.page, pageSize: q.pageSize });
    }
    return catalog.searchListings({
      businessId: id,
      statuses: q.status ? [q.status] : ['draft', 'active', 'sold', 'archived', 'blocked'],
      page: q.page,
      pageSize: q.pageSize,
    });
  });

  app.get('/businesses/:id/bookings', async (request) => {
    const id = idParam(request);
    const { user } = await ownedBusiness(ctx, request, id);
    const q = parse(ownerBookingsQuery, request.query);
    const conds: SQL[] = [eq(bookings.businessId, id)];
    if (q.status) conds.push(eq(bookings.status, q.status));
    if (q.from) conds.push(gte(bookings.startsAt, tashkentToUtc(q.from, '00:00')));
    if (q.to) conds.push(lt(bookings.startsAt, tashkentToUtc(addDays(q.to, 1), '00:00')));
    const where = and(...conds);
    const [{ total }] = (await db.select({ total: count() }).from(bookings).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(bookings)
      .where(where)
      .orderBy(q.from || q.to ? asc(bookings.startsAt) : desc(bookings.startsAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.bookings(rows, user.id), total, q.page, q.pageSize);
  });

  app.get('/businesses/:id/orders', async (request) => {
    const id = idParam(request);
    const { user } = await ownedBusiness(ctx, request, id);
    const q = parse(ownerOrdersQuery, request.query);
    const where = q.status ? and(eq(orders.businessId, id), eq(orders.status, q.status)) : eq(orders.businessId, id);
    const [{ total }] = (await db.select({ total: count() }).from(orders).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.orders(rows, user.id), total, q.page, q.pageSize);
  });

  /** Open part requests in the seller's region, newest first, with the seller's own offer. */
  app.get('/businesses/:id/request-feed', async (request) => {
    const id = idParam(request);
    const { user, business } = await ownedBusiness(ctx, request, id);
    const q = parse(paginationSchema, request.query);
    if (!business.sellsParts) return paginated([], 0, q.page, q.pageSize);
    const where = and(
      eq(partRequests.regionSlug, business.regionSlug),
      eq(partRequests.status, 'open'),
      gt(partRequests.expiresAt, new Date()),
      ne(partRequests.customerId, business.ownerId),
    );
    const [{ total }] = (await db.select({ total: count() }).from(partRequests).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(partRequests)
      .where(where)
      .orderBy(desc(partRequests.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    const items = await views.requests(rows, {
      userId: user.id,
      isAdmin: user.isAdmin,
      asBusinessId: business.id,
      ownBusinessIds: [business.id],
    });
    return paginated(items, total, q.page, q.pageSize);
  });

  /* --------------------------------- reviews -------------------------------- */

  app.get('/businesses/:id/reviews', async (request) => {
    const id = idParam(request);
    const q = parse(paginationSchema, request.query);
    const [business] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, id));
    if (!business) throw notFound('Business');
    const where = eq(reviews.businessId, id);
    const [{ total }] = (await db.select({ total: count() }).from(reviews).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(reviews)
      .where(where)
      .orderBy(desc(reviews.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.reviewDtos(rows), total, q.page, q.pageSize);
  });

  /** Only customers with a completed booking or order may review, once per booking/order. */
  app.post('/businesses/:id/reviews', async (request, reply) => {
    const id = idParam(request);
    const user = requireUser(request);
    const input = parse(reviewCreateSchema, request.body);
    const [business] = await db.select().from(businesses).where(eq(businesses.id, id));
    if (!business) throw notFound('Business');
    if (business.ownerId === user.id) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Own business');

    let bookingId: string | null = null;
    let orderId: string | null = null;
    if (input.bookingId) {
      const [b] = await db
        .select({ id: bookings.id })
        .from(bookings)
        .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
        .where(
          and(
            eq(bookings.id, input.bookingId),
            eq(bookings.businessId, id),
            eq(bookings.customerId, user.id),
            eq(bookings.status, 'completed'),
            isNull(reviews.id),
          ),
        );
      if (!b) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Not allowed');
      bookingId = b.id;
    } else if (input.orderId) {
      const [o] = await db
        .select({ id: orders.id })
        .from(orders)
        .leftJoin(reviews, eq(reviews.orderId, orders.id))
        .where(
          and(eq(orders.id, input.orderId), eq(orders.businessId, id), eq(orders.customerId, user.id), eq(orders.status, 'completed'), isNull(reviews.id)),
        );
      if (!o) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Not allowed');
      orderId = o.id;
    } else {
      const [b] = await db
        .select({ id: bookings.id })
        .from(bookings)
        .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
        .where(and(eq(bookings.businessId, id), eq(bookings.customerId, user.id), eq(bookings.status, 'completed'), isNull(reviews.id)))
        .orderBy(desc(bookings.startsAt))
        .limit(1);
      if (b) bookingId = b.id;
      else {
        const [o] = await db
          .select({ id: orders.id })
          .from(orders)
          .leftJoin(reviews, eq(reviews.orderId, orders.id))
          .where(and(eq(orders.businessId, id), eq(orders.customerId, user.id), eq(orders.status, 'completed'), isNull(reviews.id)))
          .orderBy(desc(orders.createdAt))
          .limit(1);
        if (!o) throw new AppError(403, 'REVIEW_NOT_ALLOWED', 'Not allowed');
        orderId = o.id;
      }
    }

    const row = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(reviews)
        .values({ businessId: id, authorId: user.id, bookingId, orderId, rating: input.rating, text: input.text ?? null })
        .returning();
      await recomputeRating(tx, id);
      return created!;
    });
    notify.queue({
      userId: business.ownerId,
      key: 'newReview',
      params: () => ({ rating: input.rating, text: input.text ?? '' }),
      path: `/dashboard/${id}/reviews`,
      data: { businessId: id, reviewId: row.id },
    });
    reply.status(201);
    return map.review(row, user.name);
  });

  app.post('/reviews/:id/reply', async (request) => {
    const id = idParam(request);
    const user = requireUser(request);
    const { reply } = parse(reviewReplySchema, request.body);
    const [found] = await db
      .select({ review: reviews, ownerId: businesses.ownerId })
      .from(reviews)
      .innerJoin(businesses, eq(reviews.businessId, businesses.id))
      .where(eq(reviews.id, id));
    if (!found) throw notFound('Review');
    if (found.ownerId !== user.id && !user.isAdmin) throw forbidden();
    const [row] = await db.update(reviews).set({ reply, repliedAt: new Date() }).where(eq(reviews.id, id)).returning();
    const [dto] = await views.reviewDtos([row!]);
    return dto;
  });
}
