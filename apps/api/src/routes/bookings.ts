import { bookingCreateSchema, bookingStatusSchema, formatDateTime, maskPhone, tashkentDate, translate, type BookingStatus } from '@garago/shared';
import { and, eq, gt, inArray, lt } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { bookings, businesses, serviceOfferings, users } from '../db/schema';
import { requireUser } from '../lib/auth';
import { AppError, conflict, forbidden, notFound, parse } from '../lib/errors';
import { DEFAULT_DURATION_MIN, daySlots, isBookableDate, isFarEnough } from '../lib/slots';
import { idParam } from './helpers';

/** Which status changes each side may make, from which statuses. */
const CUSTOMER_TRANSITIONS: Partial<Record<BookingStatus, BookingStatus[]>> = {
  cancelled: ['pending', 'confirmed'],
};
const BUSINESS_TRANSITIONS: Partial<Record<BookingStatus, BookingStatus[]>> = {
  confirmed: ['pending'],
  completed: ['pending', 'confirmed'],
  cancelled: ['pending', 'confirmed'],
  no_show: ['pending', 'confirmed'],
};

export function bookingRoutes(app: FastifyInstance, ctx: AppContext) {
  const { db, views, notify } = ctx;

  app.post('/bookings', { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (request, reply) => {
    const user = requireUser(request);
    const input = parse(bookingCreateSchema, request.body);
    const startsAt = new Date(input.startsAt);

    const { row, business, offeringName } = await db.transaction(async (tx) => {
      // Locking the business row serializes bookings of one business, so capacity checks cannot race.
      const [business] = await tx.select().from(businesses).where(eq(businesses.id, input.businessId)).for('update');
      if (!business || business.status !== 'active' || !business.providesServices) throw notFound('Business');
      if (business.ownerId === user.id) throw new AppError(400, 'OWN_BUSINESS', 'Cannot book your own business');

      let offering: typeof serviceOfferings.$inferSelect | undefined;
      if (input.offeringId) {
        [offering] = await tx
          .select()
          .from(serviceOfferings)
          .where(
            and(eq(serviceOfferings.id, input.offeringId), eq(serviceOfferings.businessId, business.id), eq(serviceOfferings.isActive, true)),
          );
        if (!offering) throw notFound('Service');
      }
      const duration = offering?.durationMin ?? DEFAULT_DURATION_MIN;
      const date = tashkentDate(startsAt);
      const slot = isBookableDate(date)
        ? daySlots(business.workingHours, date, duration).find((s) => s.startsAt.getTime() === startsAt.getTime())
        : undefined;
      if (!slot || !isFarEnough(slot.startsAt)) throw new AppError(400, 'SLOT_INVALID', 'Not a bookable time');

      const overlapping = await tx
        .select({ customerId: bookings.customerId })
        .from(bookings)
        .where(
          and(
            eq(bookings.businessId, business.id),
            inArray(bookings.status, ['pending', 'confirmed']),
            lt(bookings.startsAt, slot.endsAt),
            gt(bookings.endsAt, slot.startsAt),
          ),
        );
      if (overlapping.some((b) => b.customerId === user.id)) throw conflict('CONFLICT', 'You already have a booking at this time');
      if (overlapping.length >= business.bays) throw new AppError(409, 'SLOT_TAKEN', 'Slot is taken');

      const [row] = await tx
        .insert(bookings)
        .values({
          businessId: business.id,
          customerId: user.id,
          offeringId: offering?.id ?? null,
          offeringName: offering?.name ?? null,
          offeringCategory: offering?.categorySlug ?? null,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          vehicleLabel: input.vehicleLabel ?? null,
          customerNote: input.customerNote ?? null,
        })
        .returning();
      return { row: row!, business, offeringName: offering?.name ?? null };
    });

    notify.queue({
      userId: business.ownerId,
      key: 'newBooking',
      params: (lang) => ({
        customer: user.name || maskPhone(user.phone) || '—',
        service: offeringName ?? translate(lang, 'booking.anyService'),
        time: formatDateTime(row.startsAt, lang),
      }),
      path: `/dashboard/${business.id}/bookings`,
      data: { bookingId: row.id, businessId: business.id },
    });
    reply.status(201);
    const [dto] = await views.bookings([row], user.id);
    return dto;
  });

  app.patch('/bookings/:id/status', async (request) => {
    const id = idParam(request);
    const user = requireUser(request);
    const input = parse(bookingStatusSchema, request.body);
    const [found] = await db
      .select({ booking: bookings, business: businesses })
      .from(bookings)
      .innerJoin(businesses, eq(bookings.businessId, businesses.id))
      .where(eq(bookings.id, id));
    if (!found) throw notFound('Booking');
    const { booking, business } = found;
    const isCustomer = booking.customerId === user.id;
    const isBusiness = business.ownerId === user.id || user.isAdmin;
    if (!isCustomer && !isBusiness) throw forbidden();

    const now = Date.now();
    const allowedFrom = (isBusiness ? BUSINESS_TRANSITIONS : CUSTOMER_TRANSITIONS)[input.status];
    let allowed = !!allowedFrom?.includes(booking.status);
    if (allowed && !isBusiness && input.status === 'cancelled' && booking.startsAt.getTime() <= now) allowed = false;
    if (allowed && input.status === 'no_show' && booking.startsAt.getTime() > now) allowed = false;
    if (!allowed) throw new AppError(409, 'INVALID_STATUS', `Cannot change ${booking.status} to ${input.status}`);

    const [row] = await db
      .update(bookings)
      .set({
        status: input.status,
        ...(isBusiness && input.businessNote !== undefined ? { businessNote: input.businessNote } : {}),
      })
      .where(and(eq(bookings.id, id), eq(bookings.status, booking.status)))
      .returning();
    if (!row) throw new AppError(409, 'INVALID_STATUS', 'Booking changed meanwhile');

    if (isBusiness && !isCustomer) {
      notify.queue({
        userId: booking.customerId,
        key: 'bookingStatus',
        params: (lang) => ({ business: business.name, status: translate(lang, `booking.status.${input.status}`) }),
        path: '/me/bookings',
        data: { bookingId: id },
      });
    } else {
      const [customer] = await db.select({ name: users.name, phone: users.phone }).from(users).where(eq(users.id, booking.customerId));
      notify.queue({
        userId: business.ownerId,
        key: 'bookingStatus',
        params: (lang) => ({
          business: `${customer?.name || maskPhone(customer?.phone) || '—'}, ${formatDateTime(booking.startsAt, lang)}`,
          status: translate(lang, `booking.status.${input.status}`),
        }),
        path: `/dashboard/${business.id}/bookings`,
        data: { bookingId: id, businessId: business.id },
      });
    }
    const [dto] = await views.bookings([row], user.id);
    return dto;
  });
}
