import {
  carLabel,
  findRegion,
  formatPhone,
  formatPrice,
  localize,
  offerCreateSchema,
  offerStatusSchema,
  partRequestCreateSchema,
  type Lang,
} from '@garago/shared';
import { and, asc, count, eq, gt, inArray, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { businesses, listings, offers, partRequests, users } from '../db/schema';
import { requireUser } from '../lib/auth';
import { AppError, forbidden, notFound, parse } from '../lib/errors';
import { idParam, ownedBusiness, ownedBusinessIds, resolveMedia } from './helpers';

const REQUEST_TTL_DAYS = 7;
const MAX_OPEN_REQUESTS = 10;
const MAX_NOTIFIED_SELLERS = 300;

export function requestRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, map, views, notify } = ctx;

  app.post('/requests', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const user = requireUser(request);
    const input = parse(partRequestCreateSchema, request.body);
    const [{ n }] = (await db
      .select({ n: count() })
      .from(partRequests)
      .where(and(eq(partRequests.customerId, user.id), eq(partRequests.status, 'open'), gt(partRequests.expiresAt, new Date())))) as [
      { n: number },
    ];
    if (n >= MAX_OPEN_REQUESTS) throw new AppError(400, 'LIMIT_REACHED', 'Too many open requests', { max: MAX_OPEN_REQUESTS });

    const images = await resolveMedia(ctx, user.id, input.mediaIds);
    const [row] = await db
      .insert(partRequests)
      .values({
        customerId: user.id,
        title: input.title,
        description: input.description ?? null,
        makeSlug: input.makeSlug ?? null,
        modelSlug: input.modelSlug ?? null,
        year: input.year ?? null,
        categorySlug: input.categorySlug ?? null,
        regionSlug: input.regionSlug,
        images,
        expiresAt: new Date(Date.now() + REQUEST_TTL_DAYS * 86_400_000),
      })
      .returning();

    // Tell the parts sellers of the region.
    const sellers = await db
      .selectDistinct({ ownerId: businesses.ownerId })
      .from(businesses)
      .where(
        and(
          eq(businesses.regionSlug, input.regionSlug),
          eq(businesses.status, 'active'),
          eq(businesses.sellsParts, true),
          ne(businesses.ownerId, user.id),
        ),
      )
      .limit(MAX_NOTIFIED_SELLERS);
    const car = carLabel(row!.makeSlug, row!.modelSlug, row!.year);
    const region = findRegion(row!.regionSlug);
    notify.queue(
      sellers.map((s) => ({
        userId: s.ownerId,
        key: 'newRequest' as const,
        // The car when given, otherwise the region, so the text never ends in an empty dash.
        params: (lang: Lang) => ({ title: row!.title, details: car || (region ? localize(region.name, lang) : row!.regionSlug) }),
        path: `/requests/${row!.id}`,
        data: { requestId: row!.id },
      })),
    );
    reply.status(201);
    const [dto] = await views.requests([row!], { userId: user.id });
    return dto;
  });

  app.get('/requests/:id', async (request) => {
    const id = idParam(request);
    const [row] = await db.select().from(partRequests).where(eq(partRequests.id, id));
    if (!row) throw notFound('Request');
    const viewer = request.authUser;
    const isOwner = viewer?.id === row.customerId;
    const isAdmin = !!viewer?.isAdmin;
    const ownBiz = viewer ? await ownedBusinessIds(ctx, viewer.id) : [];

    // The customer sees every offer; a seller sees only their own.
    const offerRows =
      isOwner || isAdmin
        ? await db
            .select()
            .from(offers)
            .where(and(eq(offers.requestId, id), ne(offers.status, 'withdrawn')))
            .orderBy(asc(offers.price))
        : ownBiz.length
          ? await db
              .select()
              .from(offers)
              .where(and(eq(offers.requestId, id), inArray(offers.businessId, ownBiz)))
              .orderBy(asc(offers.price))
          : [];
    const offerDtos = await views.offerDtos(offerRows);
    const [dto] = await views.requests([row], { userId: viewer?.id ?? null, isAdmin, ownBusinessIds: ownBiz });
    const mine = offerDtos.filter((o) => ownBiz.includes(o.business.id));
    const myOffer = mine.find((o) => o.status === 'active' || o.status === 'accepted') ?? mine[0] ?? null;
    return { ...dto!, myOffer, offers: offerDtos };
  });

  app.post('/requests/:id/close', async (request) => {
    const id = idParam(request);
    const user = requireUser(request);
    const [row] = await db.select().from(partRequests).where(eq(partRequests.id, id));
    if (!row) throw notFound('Request');
    if (row.customerId !== user.id && !user.isAdmin) throw forbidden();
    const [updated] = await db.update(partRequests).set({ status: 'closed' }).where(eq(partRequests.id, id)).returning();
    const [dto] = await views.requests([updated!], { userId: user.id, isAdmin: user.isAdmin });
    return dto;
  });

  /** A seller answers a request; answering again updates the same offer. */
  app.post('/requests/:id/offers', { config: { rateLimit: { max: 60, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const id = idParam(request);
    const input = parse(offerCreateSchema, request.body);
    const { business } = await ownedBusiness(ctx, request, input.businessId);
    if (business.status !== 'active' || !business.sellsParts) throw new AppError(400, 'VALIDATION', 'This business does not sell parts');

    const [req] = await db.select().from(partRequests).where(eq(partRequests.id, id));
    if (!req) throw notFound('Request');
    if (req.status !== 'open' || req.expiresAt.getTime() < Date.now()) throw new AppError(409, 'INVALID_STATUS', 'Request is closed');
    if (req.customerId === business.ownerId) throw new AppError(400, 'OWN_BUSINESS', 'Cannot answer your own request');
    if (input.listingId) {
      const [listing] = await db
        .select({ id: listings.id })
        .from(listings)
        .where(and(eq(listings.id, input.listingId), eq(listings.businessId, business.id)));
      if (!listing) throw notFound('Listing');
    }

    const [existing] = await db
      .select()
      .from(offers)
      .where(and(eq(offers.requestId, id), eq(offers.businessId, business.id)));
    if (existing?.status === 'accepted') throw new AppError(409, 'INVALID_STATUS', 'Offer already accepted');
    const values = {
      price: input.price,
      condition: input.condition,
      note: input.note ?? null,
      listingId: input.listingId ?? null,
      status: 'active' as const,
    };
    const [row] = await db
      .insert(offers)
      .values({ requestId: id, businessId: business.id, ...values })
      .onConflictDoUpdate({ target: [offers.requestId, offers.businessId], set: { ...values, updatedAt: new Date() } })
      .returning();

    if (existing?.status !== 'active') {
      notify.queue({
        userId: req.customerId,
        key: 'newOffer',
        params: (lang) => ({ business: business.name, price: formatPrice(input.price, lang) }),
        path: `/requests/${id}`,
        data: { requestId: id, offerId: row!.id },
      });
    }
    reply.status(existing ? 200 : 201);
    return map.offer(row!, business);
  });

  app.patch('/offers/:id', async (request) => {
    const id = idParam(request);
    const user = requireUser(request);
    const { status } = parse(offerStatusSchema, request.body);
    const [found] = await db
      .select({ offer: offers, request: partRequests, business: businesses })
      .from(offers)
      .innerJoin(partRequests, eq(offers.requestId, partRequests.id))
      .innerJoin(businesses, eq(offers.businessId, businesses.id))
      .where(eq(offers.id, id));
    if (!found) throw notFound('Offer');
    const { offer, request: req, business } = found;

    if (status === 'withdrawn') {
      if (business.ownerId !== user.id && !user.isAdmin) throw forbidden();
    } else if (req.customerId !== user.id && !user.isAdmin) {
      throw forbidden();
    }
    if (offer.status !== 'active') throw new AppError(409, 'INVALID_STATUS', `Offer is ${offer.status}`);

    const [row] = await db
      .update(offers)
      .set({ status })
      .where(and(eq(offers.id, id), eq(offers.status, 'active')))
      .returning();
    if (!row) throw new AppError(409, 'INVALID_STATUS', 'Offer changed meanwhile');

    if (status === 'accepted') {
      const [customer] = await db.select({ phone: users.phone }).from(users).where(eq(users.id, req.customerId));
      notify.queue({
        userId: business.ownerId,
        key: 'offerAccepted',
        params: () => ({ title: req.title, phone: formatPhone(customer?.phone) || '—' }),
        path: `/requests/${req.id}`,
        data: { requestId: req.id, offerId: id },
      });
    }
    return map.offer(row, business);
  });
}
