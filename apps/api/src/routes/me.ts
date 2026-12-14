import { paginationSchema, updateMeSchema, vehicleSchema } from '@avgo/shared';
import { and, asc, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import { bookings, businesses, notifications, orders, partRequests, users, vehicles } from '../db/schema';
import { requireUser } from '../lib/auth';
import { paginated } from '../lib/dto';
import { AppError, notFound, parse } from '../lib/errors';
import { deleteAccount } from '../services/account';
import { idParam, pageOf } from './helpers';

const MAX_VEHICLES = 10;

const markReadSchema = z.object({ ids: z.array(z.uuid()).max(200).optional() });
const vehicleUpdateSchema = vehicleSchema.partial();

export function meRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, map, views, notify, storage } = ctx;

  app.get('/me', async (request) => map.user(requireUser(request)));

  app.patch('/me', async (request) => {
    const user = requireUser(request);
    const input = parse(updateMeSchema, request.body);
    if (input.name === undefined && input.lang === undefined) return map.user(user);
    const [row] = await db.update(users).set(input).where(eq(users.id, user.id)).returning();
    return map.user(row!);
  });

  /**
   * Deletes the account and everything that belongs to it, at once and for good
   * (app stores require this to be possible from inside the app). A blocked account
   * cannot do this itself, so a block cannot be shed by signing up again.
   */
  app.delete('/me', async (request, reply) => {
    const user = requireUser(request);
    const { notifications, files } = await deleteAccount(db, user);
    notify.queue(notifications);
    // The account is gone either way; housekeeping removes photos left behind in the database.
    await storage.remove(files).catch((err: unknown) => request.log.error({ err }, 'Removing the photos of a deleted account failed'));
    request.log.info({ userId: user.id, files: files.length }, 'Account deleted');
    return reply.code(204).send();
  });

  /* -------------------------------- vehicles -------------------------------- */

  app.get('/me/vehicles', async (request) => {
    const user = requireUser(request);
    const rows = await db.select().from(vehicles).where(eq(vehicles.userId, user.id)).orderBy(asc(vehicles.createdAt));
    return rows.map(map.vehicle);
  });

  app.post('/me/vehicles', async (request, reply) => {
    const user = requireUser(request);
    const input = parse(vehicleSchema, request.body);
    const [{ n }] = (await db.select({ n: count() }).from(vehicles).where(eq(vehicles.userId, user.id))) as [{ n: number }];
    if (n >= MAX_VEHICLES) throw new AppError(400, 'LIMIT_REACHED', 'Too many vehicles', { max: MAX_VEHICLES });
    const [row] = await db
      .insert(vehicles)
      .values({
        userId: user.id,
        makeSlug: input.makeSlug,
        modelSlug: input.modelSlug ?? null,
        year: input.year ?? null,
        vin: input.vin ?? null,
        plate: input.plate ?? null,
        nickname: input.nickname ?? null,
      })
      .returning();
    reply.status(201);
    return map.vehicle(row!);
  });

  app.patch('/me/vehicles/:id', async (request) => {
    const user = requireUser(request);
    const id = idParam(request);
    // Partial update: keys that are not sent stay as they are; null clears an optional field.
    const input = parse(vehicleUpdateSchema, request.body);
    const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
    const where = and(eq(vehicles.id, id), eq(vehicles.userId, user.id));
    const [row] = Object.keys(changes).length
      ? await db.update(vehicles).set(changes).where(where).returning()
      : await db.select().from(vehicles).where(where);
    if (!row) throw notFound('Vehicle');
    return map.vehicle(row);
  });

  app.delete('/me/vehicles/:id', async (request, reply) => {
    const user = requireUser(request);
    const id = idParam(request);
    const deleted = await db
      .delete(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.userId, user.id)))
      .returning({ id: vehicles.id });
    if (!deleted.length) throw notFound('Vehicle');
    return reply.status(204).send();
  });

  /* ------------------------------ my activity ------------------------------- */

  app.get('/me/bookings', async (request) => {
    const user = requireUser(request);
    const q = parse(paginationSchema, request.query);
    const where = eq(bookings.customerId, user.id);
    const [{ total }] = (await db.select({ total: count() }).from(bookings).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(bookings)
      .where(where)
      .orderBy(desc(bookings.startsAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.bookings(rows, user.id), total, q.page, q.pageSize);
  });

  app.get('/me/orders', async (request) => {
    const user = requireUser(request);
    const q = parse(paginationSchema, request.query);
    const where = eq(orders.customerId, user.id);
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

  app.get('/me/requests', async (request) => {
    const user = requireUser(request);
    const q = parse(paginationSchema, request.query);
    const where = eq(partRequests.customerId, user.id);
    const [{ total }] = (await db.select({ total: count() }).from(partRequests).where(where)) as [{ total: number }];
    const rows = await db
      .select()
      .from(partRequests)
      .where(where)
      .orderBy(desc(partRequests.createdAt))
      .limit(pageOf(q).limit)
      .offset(pageOf(q).offset);
    return paginated(await views.requests(rows, { userId: user.id }), total, q.page, q.pageSize);
  });

  app.get('/me/businesses', async (request) => {
    const user = requireUser(request);
    const rows = await db.select().from(businesses).where(eq(businesses.ownerId, user.id)).orderBy(asc(businesses.createdAt));
    return views.businessDtos(rows, { includeOwner: true });
  });

  /* ------------------------------ notifications ----------------------------- */

  app.get('/me/notifications', async (request) => {
    const user = requireUser(request);
    const q = parse(paginationSchema, request.query);
    const where = eq(notifications.userId, user.id);
    const [totalRows, unreadRows, rows] = await Promise.all([
      db.select({ n: count() }).from(notifications).where(where),
      db
        .select({ n: count() })
        .from(notifications)
        .where(and(where, isNull(notifications.readAt))),
      db
        .select()
        .from(notifications)
        .where(where)
        .orderBy(desc(notifications.createdAt))
        .limit(pageOf(q).limit)
        .offset(pageOf(q).offset),
    ]);
    const total = totalRows[0]?.n ?? 0;
    const unread = unreadRows[0]?.n ?? 0;
    return { ...paginated(rows.map(map.notification), total, q.page, q.pageSize), unread };
  });

  app.post('/me/notifications/read', async (request) => {
    const user = requireUser(request);
    const { ids } = parse(markReadSchema, request.body);
    const conds = [eq(notifications.userId, user.id), isNull(notifications.readAt)];
    if (ids?.length) conds.push(inArray(notifications.id, ids));
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(...conds));
    return { ok: true as const };
  });
}
