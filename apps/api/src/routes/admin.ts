import {
  adminBusinessPatchSchema,
  adminListingPatchSchema,
  adminUserPatchSchema,
  paginationSchema,
  tashkentDate,
  tashkentToUtc,
  type AdminStatsDto,
} from '@garago/shared';
import { and, count, desc, eq, gt, gte, ilike, or, type SQL } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { aiUsage, bookings, businesses, listings, orders, partRequests, users } from '../db/schema';
import { requireAdmin } from '../lib/auth';
import { paginated } from '../lib/dto';
import { AppError, notFound, parse } from '../lib/errors';
import { idParam, pageOf } from './helpers';

const businessesQuery = paginationSchema.extend({
  status: z.enum(['active', 'hidden', 'blocked']).optional(),
  verified: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
const usersQuery = paginationSchema.extend({ q: z.string().trim().max(60).optional() });

export function adminRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, map, views } = ctx;

  app.get('/admin/stats', async (request): Promise<AdminStatsDto> => {
    requireAdmin(request);
    const dayStart = tashkentToUtc(tashkentDate(), '00:00');
    const one = async (query: Promise<Array<{ n: number }>>) => (await query)[0]?.n ?? 0;
    const [usersN, businessesN, pending, activeListings, bookingsN, ordersN, openRequests, aiToday] = await Promise.all([
      one(db.select({ n: count() }).from(users)),
      one(db.select({ n: count() }).from(businesses)),
      one(
        db
          .select({ n: count() })
          .from(businesses)
          .where(and(eq(businesses.isVerified, false), eq(businesses.status, 'active'))),
      ),
      one(db.select({ n: count() }).from(listings).where(eq(listings.status, 'active'))),
      one(db.select({ n: count() }).from(bookings)),
      one(db.select({ n: count() }).from(orders)),
      one(
        db
          .select({ n: count() })
          .from(partRequests)
          .where(and(eq(partRequests.status, 'open'), gt(partRequests.expiresAt, new Date()))),
      ),
      one(db.select({ n: count() }).from(aiUsage).where(gte(aiUsage.createdAt, dayStart))),
    ]);
    return {
      users: usersN,
      businesses: businessesN,
      pendingVerification: pending,
      activeListings,
      bookings: bookingsN,
      orders: ordersN,
      openRequests,
      aiCallsToday: aiToday,
    };
  });

  app.get('/admin/businesses', async (request) => {
    requireAdmin(request);
    const q = parse(businessesQuery, request.query);
    const conds: SQL[] = [];
    if (q.status) conds.push(eq(businesses.status, q.status));
    if (q.verified !== undefined) conds.push(eq(businesses.isVerified, q.verified));
    const where = conds.length ? and(...conds) : undefined;
    const [{ total }] = (await db.select({ total: count() }).from(businesses).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(businesses)
      .where(where)
      .orderBy(desc(businesses.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.businessDtos(rows, { includeOwner: true }), total, q.page, q.pageSize);
  });

  app.patch('/admin/businesses/:id', async (request) => {
    requireAdmin(request);
    const id = idParam(request);
    const input = parse(adminBusinessPatchSchema, request.body);
    const [row] = await db.update(businesses).set(input).where(eq(businesses.id, id)).returning();
    if (!row) throw notFound('Business');
    const [dto] = await views.businessDtos([row], { includeOwner: true });
    return dto;
  });

  app.patch('/admin/listings/:id', async (request) => {
    requireAdmin(request);
    const id = idParam(request);
    const { status } = parse(adminListingPatchSchema, request.body);
    const [row] = await db.update(listings).set({ status }).where(eq(listings.id, id)).returning();
    if (!row) throw notFound('Listing');
    const [dto] = await views.listings([row]);
    return dto;
  });

  app.get('/admin/users', async (request) => {
    requireAdmin(request);
    const q = parse(usersQuery, request.query);
    let where: SQL | undefined;
    if (q.q) {
      const digits = q.q.replace(/\D/g, '');
      const options: SQL[] = [ilike(users.name, `%${q.q.replace(/[%_\\]/g, '')}%`)];
      if (digits.length >= 3) options.push(ilike(users.phone, `%${digits}%`));
      where = or(...options);
    }
    const [{ total }] = (await db.select({ total: count() }).from(users).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(
      rows.map((u) => ({ ...map.user(u), isBlocked: u.isBlocked })),
      total,
      q.page,
      q.pageSize,
    );
  });

  app.patch('/admin/users/:id', async (request) => {
    const admin = requireAdmin(request);
    const id = idParam(request);
    const { isBlocked } = parse(adminUserPatchSchema, request.body);
    if (id === admin.id) throw new AppError(400, 'VALIDATION', 'You cannot block yourself');
    const [row] = await db.update(users).set({ isBlocked }).where(eq(users.id, id)).returning();
    if (!row) throw notFound('User');
    return { ...map.user(row), isBlocked: row.isBlocked };
  });
}
