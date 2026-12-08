import { formatDateTime, maskPhone, translate } from '@avgo/shared';
import { and, eq, gt, inArray, ne, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { bookings, businesses, listings, media, orders, otpCodes, reviews, users } from '../db/schema';
import type { UserRow } from '../lib/dto';
import { recomputeRating } from '../routes/businesses';
import type { NotifyInput } from './notify';

const OPEN_BOOKING = ['pending', 'confirmed'] as const;
const OPEN_ORDER = ['new', 'confirmed', 'ready'] as const;

export interface DeletedAccount {
  /** Tells the other side of each open booking and order that it was cancelled. */
  notifications: NotifyInput[];
  /** Upload paths (originals and thumbnails) of the user's photos, removed after commit. */
  files: string[];
}

/**
 * Deletes a user and everything that is theirs: their businesses (with listings, services and
 * the orders and bookings made there), their own orders, bookings, part requests, reviews,
 * vehicles, notifications and photos. The database cascades from the user row; this adds what a
 * cascade cannot do. Stock held by their open orders goes back on sale, businesses they reviewed
 * get their rating recomputed, and the other side of each open booking or order is told it was
 * cancelled.
 */
export async function deleteAccount(db: Db, user: UserRow): Promise<DeletedAccount> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const notifications: NotifyInput[] = [];
    const customer = user.name || maskPhone(user.phone) || '—';

    // As a customer: upcoming bookings and open orders at other people's businesses.
    const myBookings = await tx
      .select({ booking: bookings, ownerId: businesses.ownerId })
      .from(bookings)
      .innerJoin(businesses, eq(bookings.businessId, businesses.id))
      .where(
        and(
          eq(bookings.customerId, user.id),
          ne(businesses.ownerId, user.id),
          inArray(bookings.status, [...OPEN_BOOKING]),
          gt(bookings.endsAt, now),
        ),
      );
    for (const { booking, ownerId } of myBookings) {
      notifications.push({
        userId: ownerId,
        key: 'bookingStatus',
        params: (lang) => ({
          business: `${customer}, ${formatDateTime(booking.startsAt, lang)}`,
          status: translate(lang, 'booking.status.cancelled'),
        }),
        path: `/dashboard/${booking.businessId}/bookings`,
        data: { businessId: booking.businessId },
      });
    }

    const myOrders = await tx
      .select({ order: orders, ownerId: businesses.ownerId })
      .from(orders)
      .innerJoin(businesses, eq(orders.businessId, businesses.id))
      .where(and(eq(orders.customerId, user.id), ne(businesses.ownerId, user.id), inArray(orders.status, [...OPEN_ORDER])));
    for (const { order, ownerId } of myOrders) {
      if (order.stockReserved && order.listingId) {
        // The same give-back as cancelling the order.
        await tx
          .update(listings)
          .set({
            stock: sql`${listings.stock} + ${order.quantity}`,
            status: sql`case when ${listings.status} = 'sold' then 'active'::listing_status else ${listings.status} end`,
          })
          .where(eq(listings.id, order.listingId));
      }
      notifications.push({
        userId: ownerId,
        key: 'orderStatus',
        params: (lang) => ({ listing: order.listingTitle, status: translate(lang, 'order.status.cancelled') }),
        path: `/dashboard/${order.businessId}/orders`,
        data: { businessId: order.businessId },
      });
    }

    // As a business owner: other customers' upcoming bookings and open orders at the user's businesses.
    const own = await tx.select({ id: businesses.id, name: businesses.name }).from(businesses).where(eq(businesses.ownerId, user.id));
    if (own.length) {
      const ownIds = own.map((b) => b.id);
      const names = new Map(own.map((b) => [b.id, b.name]));
      const theirBookings = await tx
        .select()
        .from(bookings)
        .where(
          and(
            inArray(bookings.businessId, ownIds),
            ne(bookings.customerId, user.id),
            inArray(bookings.status, [...OPEN_BOOKING]),
            gt(bookings.endsAt, now),
          ),
        );
      for (const booking of theirBookings) {
        notifications.push({
          userId: booking.customerId,
          key: 'bookingStatus',
          params: (lang) => ({ business: names.get(booking.businessId) ?? '—', status: translate(lang, 'booking.status.cancelled') }),
          path: '/me/bookings',
        });
      }
      const theirOrders = await tx
        .select()
        .from(orders)
        .where(and(inArray(orders.businessId, ownIds), ne(orders.customerId, user.id), inArray(orders.status, [...OPEN_ORDER])));
      for (const order of theirOrders) {
        notifications.push({
          userId: order.customerId,
          key: 'orderStatus',
          params: (lang) => ({ listing: order.listingTitle, status: translate(lang, 'order.status.cancelled') }),
          path: '/me/orders',
        });
      }
    }

    const reviewed = await tx.selectDistinct({ id: reviews.businessId }).from(reviews).where(eq(reviews.authorId, user.id));
    const photos = await tx.select({ path: media.path, thumbPath: media.thumbPath }).from(media).where(eq(media.ownerId, user.id));

    if (user.phone) await tx.delete(otpCodes).where(eq(otpCodes.phone, user.phone));
    await tx.delete(users).where(eq(users.id, user.id));
    // A deleted business is simply not found here.
    for (const { id } of reviewed) await recomputeRating(tx, id);

    return { notifications, files: photos.flatMap((p) => [p.path, p.thumbPath]) };
  });
}
