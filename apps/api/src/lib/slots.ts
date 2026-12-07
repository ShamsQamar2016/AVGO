import { addDays, minutesOf, tashkentDate, tashkentToUtc, timeOf, weekdayOf, type WorkingHours } from '@garago/shared';

/** Slots start every 30 minutes. */
export const SLOT_STEP_MIN = 30;
/** A booking must start at least this far in the future. */
export const BOOKING_LEAD_MIN = 30;
/** Bookings can be made this many days ahead. */
export const BOOKING_HORIZON_DAYS = 30;
export const DEFAULT_DURATION_MIN = 60;

export interface Slot {
  time: string;
  startsAt: Date;
  endsAt: Date;
}

/** Candidate slots of a Tashkent local date within working hours (end of the service included). */
export function daySlots(hours: WorkingHours, localDate: string, durationMin: number): Slot[] {
  const range = hours[weekdayOf(localDate)];
  if (!range) return [];
  const open = minutesOf(range[0]);
  const close = minutesOf(range[1]);
  const slots: Slot[] = [];
  // Long services may end after closing time; only the start has to fit into the day.
  const lastStart = Math.max(open, close - Math.min(durationMin, close - open));
  for (let m = open; m <= lastStart && m < close; m += SLOT_STEP_MIN) {
    const time = timeOf(m);
    const startsAt = tashkentToUtc(localDate, time);
    slots.push({ time, startsAt, endsAt: new Date(startsAt.getTime() + durationMin * 60_000) });
  }
  return slots;
}

/** Is the local date within the bookable window (today … today + horizon)? */
export function isBookableDate(localDate: string, now = new Date()): boolean {
  const today = tashkentDate(now);
  return localDate >= today && localDate <= addDays(today, BOOKING_HORIZON_DAYS);
}

export function isFarEnough(startsAt: Date, now = new Date()): boolean {
  return startsAt.getTime() >= now.getTime() + BOOKING_LEAD_MIN * 60_000;
}

/** Number of bookings overlapping [start, end). */
export function overlapCount(bookings: Array<{ startsAt: Date; endsAt: Date }>, start: Date, end: Date): number {
  return bookings.filter((b) => b.startsAt < end && b.endsAt > start).length;
}
