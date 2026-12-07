import { listingCreateSchema, listingQuerySchema, listingUpdateSchema, makeSchema, partCategorySchema, type CompatInput } from '@garago/shared';
import { count, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import type { DbOrTx } from '../db';
import { businesses, listingCompat, listings } from '../db/schema';
import type { ListingRow } from '../lib/dto';
import { AppError, forbidden, notFound, parse } from '../lib/errors';
import { listingSearchText } from '../lib/search';
import { idParam, ownedBusiness, resolveMedia, resolveMediaKeeping } from './helpers';

const MAX_LISTINGS_PER_BUSINESS = 2000;

const priceStatsQuery = z.object({
  q: z.string().trim().max(200).optional(),
  category: partCategorySchema.optional(),
  make: makeSchema.optional(),
  model: z.string().max(60).optional(),
});

type CompatValue = { makeSlug: string; modelSlug: string | null; yearFrom: number | null; yearTo: number | null };

/** Cleans compatibility rows: swaps reversed year ranges and drops duplicates. */
export function normalizeCompat(list: CompatInput[]): CompatValue[] {
  const seen = new Set<string>();
  const out: CompatValue[] = [];
  for (const c of list) {
    let yearFrom = c.yearFrom ?? null;
    let yearTo = c.yearTo ?? null;
    if (yearFrom != null && yearTo != null && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
    const value = { makeSlug: c.makeSlug, modelSlug: c.modelSlug?.trim() || null, yearFrom, yearTo };
    const key = JSON.stringify(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

async function replaceCompat(tx: DbOrTx, listingId: string, compat: CompatValue[]) {
  await tx.delete(listingCompat).where(eq(listingCompat.listingId, listingId));
  if (compat.length) await tx.insert(listingCompat).values(compat.map((c) => ({ ...c, listingId })));
}

export function listingRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, views, catalog } = ctx;

  async function listingDto(row: ListingRow) {
    const [dto] = await views.listings([row]);
    if (!dto) throw notFound('Listing');
    return dto;
  }

  app.get('/listings', async (request) => catalog.searchListings(parse(listingQuerySchema, request.query)));

  app.get('/listings/price-stats', async (request) => catalog.priceStats(parse(priceStatsQuery, request.query)));

  app.get('/listings/:id', async (request) => {
    const id = idParam(request);
    const [found] = await db
      .select({ listing: listings, business: businesses })
      .from(listings)
      .innerJoin(businesses, eq(listings.businessId, businesses.id))
      .where(eq(listings.id, id));
    if (!found) throw notFound('Listing');
    const viewer = request.authUser;
    const canManage = !!viewer && (viewer.id === found.business.ownerId || viewer.isAdmin);
    const isPublic = found.listing.status === 'active' && found.business.status === 'active';
    // Sold listings stay reachable from old links and orders.
    if (!isPublic && !canManage && found.listing.status !== 'sold') throw notFound('Listing');

    if (!canManage && isPublic) {
      await db
        .update(listings)
        .set({ views: sql`${listings.views} + 1`, updatedAt: sql`${listings.updatedAt}` })
        .where(eq(listings.id, id));
    }
    const [dto] = await views.listingDtos([found]);
    const compat = dto!.compat;
    const similar = await catalog.searchListings({
      category: found.listing.categorySlug,
      make: compat[0]?.makeSlug,
      model: compat[0]?.modelSlug ?? undefined,
      excludeId: id,
      pageSize: 8,
    });
    return { ...dto!, similar: similar.items };
  });

  app.post('/listings', async (request, reply) => {
    const input = parse(listingCreateSchema, request.body);
    const { user, business } = await ownedBusiness(ctx, request, input.businessId);
    if (business.status === 'blocked') throw forbidden();
    if (!business.sellsParts) throw new AppError(400, 'VALIDATION', 'This business does not sell parts');
    const [{ n }] = (await db.select({ n: count() }).from(listings).where(eq(listings.businessId, business.id))) as [{ n: number }];
    if (n >= MAX_LISTINGS_PER_BUSINESS) throw new AppError(400, 'LIMIT_REACHED', 'Too many listings', { max: MAX_LISTINGS_PER_BUSINESS });

    const images = await resolveMedia(ctx, user.id, input.mediaIds);
    const compat = input.isUniversal ? [] : normalizeCompat(input.compat);
    const row = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(listings)
        .values({
          businessId: business.id,
          title: input.title,
          description: input.description,
          categorySlug: input.categorySlug,
          condition: input.condition,
          price: input.price,
          isNegotiable: input.isNegotiable,
          brand: input.brand ?? null,
          oemNumber: input.oemNumber ?? null,
          stock: input.stock,
          status: input.status,
          images,
          isUniversal: input.isUniversal,
          searchText: listingSearchText({ ...input, compat }),
        })
        .returning();
      await replaceCompat(tx, created!.id, compat);
      return created!;
    });
    reply.status(201);
    return listingDto(row);
  });

  app.patch('/listings/:id', async (request) => {
    const id = idParam(request);
    const input = parse(listingUpdateSchema, request.body);
    const [current] = await db.select().from(listings).where(eq(listings.id, id));
    if (!current) throw notFound('Listing');
    const { user } = await ownedBusiness(ctx, request, current.businessId);
    if (current.status === 'blocked' && !user.isAdmin) throw forbidden('FORBIDDEN');

    const patch: Partial<typeof listings.$inferInsert> = {};
    const simple = ['title', 'description', 'categorySlug', 'condition', 'price', 'isNegotiable', 'stock', 'isUniversal', 'status'] as const;
    for (const key of simple) {
      if (input[key] !== undefined) (patch as Record<string, unknown>)[key] = input[key];
    }
    if (input.brand !== undefined) patch.brand = input.brand;
    if (input.oemNumber !== undefined) patch.oemNumber = input.oemNumber;
    if (input.mediaIds !== undefined) patch.images = await resolveMediaKeeping(ctx, user.id, input.mediaIds, current.images);
    // Stock drives availability unless the seller sets the status: restocking a sold-out listing
    // puts it back on sale, and an active listing with no stock left is sold out.
    if (input.stock !== undefined && input.status === undefined) {
      if (input.stock > 0 && current.status === 'sold') patch.status = 'active';
      if (input.stock === 0 && current.status === 'active') patch.status = 'sold';
    }

    const row = await db.transaction(async (tx) => {
      const isUniversal = input.isUniversal ?? current.isUniversal;
      let compat: CompatValue[];
      if (input.compat !== undefined || input.isUniversal !== undefined) {
        compat = isUniversal ? [] : normalizeCompat(input.compat ?? (await tx.select().from(listingCompat).where(eq(listingCompat.listingId, id))));
        await replaceCompat(tx, id, compat);
      } else {
        compat = await tx.select().from(listingCompat).where(eq(listingCompat.listingId, id));
      }
      const merged = { ...current, ...patch };
      patch.searchText = listingSearchText({ ...merged, isUniversal, compat });
      const [updated] = await tx.update(listings).set(patch).where(eq(listings.id, id)).returning();
      return updated!;
    });
    return listingDto(row);
  });

  app.delete('/listings/:id', async (request, reply) => {
    const id = idParam(request);
    const [current] = await db.select().from(listings).where(eq(listings.id, id));
    if (!current) throw notFound('Listing');
    await ownedBusiness(ctx, request, current.businessId);
    await db.delete(listings).where(eq(listings.id, id));
    return reply.status(204).send();
  });
}
