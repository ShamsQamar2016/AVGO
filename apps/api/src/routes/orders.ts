import { orderCreateSchema, orderStatusSchema, translate, type OrderStatus } from '@garago/shared';
import { and, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { businesses, listings, orders } from '../db/schema';
import { requireUser } from '../lib/auth';
import { AppError, forbidden, notFound, parse } from '../lib/errors';
import { idParam } from './helpers';

const CUSTOMER_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  cancelled: ['new', 'confirmed'],
};
const BUSINESS_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  confirmed: ['new'],
  ready: ['confirmed'],
  completed: ['confirmed', 'ready'],
  cancelled: ['new', 'confirmed', 'ready'],
};

export function orderRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, views, notify } = ctx;

  app.post('/orders', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const user = requireUser(request);
    const input = parse(orderCreateSchema, request.body);
    const [found] = await db
      .select({ listing: listings, business: businesses })
      .from(listings)
      .innerJoin(businesses, eq(listings.businessId, businesses.id))
      .where(eq(listings.id, input.listingId));
    if (!found || found.listing.status !== 'active' || found.business.status !== 'active') throw notFound('Listing');
    const { listing, business } = found;
    if (business.ownerId === user.id) throw new AppError(400, 'OWN_BUSINESS', 'Cannot order from your own business');
    if (input.quantity > listing.stock) throw new AppError(400, 'OUT_OF_STOCK', 'Not enough stock', { stock: listing.stock });

    const [row] = await db
      .insert(orders)
      .values({
        listingId: listing.id,
        listingTitle: listing.title,
        listingImage: listing.images[0] ?? null,
        businessId: business.id,
        customerId: user.id,
        quantity: input.quantity,
        unitPrice: listing.price,
        total: listing.price * input.quantity,
        delivery: input.delivery,
        address: input.delivery === 'delivery' ? (input.address ?? null) : null,
        customerNote: input.customerNote ?? null,
      })
      .returning();
    notify.queue({
      userId: business.ownerId,
      key: 'newOrder',
      params: () => ({ listing: listing.title, qty: input.quantity }),
      path: `/dashboard/${business.id}/orders`,
      data: { orderId: row!.id, businessId: business.id },
    });
    reply.status(201);
    const [dto] = await views.orders([row!], user.id);
    return dto;
  });

  app.patch('/orders/:id/status', async (request) => {
    const id = idParam(request);
    const user = requireUser(request);
    const { status } = parse(orderStatusSchema, request.body);

    const result = await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for('update');
      if (!order) throw notFound('Order');
      const [business] = await tx.select().from(businesses).where(eq(businesses.id, order.businessId));
      if (!business) throw notFound('Order');
      const isCustomer = order.customerId === user.id;
      const isBusiness = business.ownerId === user.id || user.isAdmin;
      if (!isCustomer && !isBusiness) throw forbidden();
      const allowedFrom = (isBusiness ? BUSINESS_TRANSITIONS : CUSTOMER_TRANSITIONS)[status];
      if (!allowedFrom?.includes(order.status)) throw new AppError(409, 'INVALID_STATUS', `Cannot change ${order.status} to ${status}`);

      let stockReserved = order.stockReserved;
      if (status === 'confirmed' && order.listingId) {
        // Confirming takes the items from stock; a sold-out listing leaves the catalog.
        const [listing] = await tx.select().from(listings).where(eq(listings.id, order.listingId)).for('update');
        if (listing) {
          if (listing.stock < order.quantity) throw new AppError(409, 'OUT_OF_STOCK', 'Not enough stock', { stock: listing.stock });
          const stock = listing.stock - order.quantity;
          await tx
            .update(listings)
            .set({ stock, ...(stock === 0 && listing.status === 'active' ? { status: 'sold' as const } : {}) })
            .where(eq(listings.id, listing.id));
          stockReserved = true;
        }
      }
      if (status === 'cancelled' && order.stockReserved && order.listingId) {
        await tx
          .update(listings)
          .set({
            stock: sql`${listings.stock} + ${order.quantity}`,
            status: sql`case when ${listings.status} = 'sold' then 'active'::listing_status else ${listings.status} end`,
          })
          .where(eq(listings.id, order.listingId));
        stockReserved = false;
      }
      const [row] = await tx.update(orders).set({ status, stockReserved }).where(eq(orders.id, id)).returning();
      return { row: row!, business, isCustomer, isBusiness };
    });

    const { row, business, isBusiness, isCustomer } = result;
    notify.queue({
      userId: isBusiness && !isCustomer ? row.customerId : business.ownerId,
      key: 'orderStatus',
      params: (lang) => ({ listing: row.listingTitle, status: translate(lang, `order.status.${status}`) }),
      path: isBusiness && !isCustomer ? '/me/orders' : `/dashboard/${business.id}/orders`,
      data: { orderId: id, businessId: business.id },
    });
    const [dto] = await views.orders([row], user.id);
    return dto;
  });
}
