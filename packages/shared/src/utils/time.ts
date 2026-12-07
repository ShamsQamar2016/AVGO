/**
 * Uzbekistan uses a single time zone, UTC+5, with no daylight saving time.
 * All dates are stored in UTC; these helpers convert to and from Tashkent local time.
 */
export const TASHKENT_OFFSET_MINUTES = 5 * 60;
const OFFSET_MS = TASHKENT_OFFSET_MINUTES * 60_000;

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const WEEKDAYS: readonly WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Working hours per weekday: ["09:00", "19:00"] or null when closed. */
export type WorkingHours = Record<WeekdayKey, [string, string] | null>;

export const DEFAULT_WORKING_HOURS: WorkingHours = {
  mon: ['09:00', '19:00'],
  tue: ['09:00', '19:00'],
  wed: ['09:00', '19:00'],
  thu: ['09:00', '19:00'],
  fri: ['09:00', '19:00'],
  sat: ['09:00', '18:00'],
  sun: null,
};

/** Shifts a UTC instant into a Date whose UTC fields read as Tashkent wall-clock time. */
function toLocalFields(date: Date): Date {
  return new Date(date.getTime() + OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Tashkent local date "YYYY-MM-DD" of an instant. */
export function tashkentDate(date: Date = new Date()): string {
  const d = toLocalFields(date);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Tashkent local time "HH:MM" of an instant. */
export function tashkentTime(date: Date): string {
  const d = toLocalFields(date);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Converts Tashkent local date + "HH:MM" to a UTC instant. */
export function tashkentToUtc(localDate: string, time: string): Date {
  const [y, mo, d] = localDate.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(Date.UTC(y!, mo! - 1, d!, h!, mi!) - OFFSET_MS);
}

/** Weekday key of a Tashkent local date "YYYY-MM-DD". */
export function weekdayOf(localDate: string): WeekdayKey {
  const [y, mo, d] = localDate.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y!, mo! - 1, d!)).getUTCDay(); // 0 = Sunday
  return WEEKDAYS[(jsDay + 6) % 7]!;
}

/** Adds days to a local date string. */
export function addDays(localDate: string, days: number): string {
  const [y, mo, d] = localDate.split('-').map(Number);
  const next = new Date(Date.UTC(y!, mo! - 1, d! + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h! * 60 + m!;
}

export function timeOf(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** True if `time` is a valid "HH:MM" between 00:00 and 24:00. */
export function isValidTime(time: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  const total = minutesOf(time);
  return total >= 0 && total <= 24 * 60 && Number(time.slice(3)) < 60;
}

/** Is a business open now (Tashkent time)? */
export function isOpenAt(hours: WorkingHours | null | undefined, at: Date = new Date()): boolean {
  if (!hours) return false;
  const day = weekdayOf(tashkentDate(at));
  const range = hours[day];
  if (!range) return false;
  const now = minutesOf(tashkentTime(at));
  return now >= minutesOf(range[0]) && now < minutesOf(range[1]);
}

/** "15 dekabr, 14:30" style label in the given language. */
export function formatDateTime(iso: string | Date, lang: 'uz' | 'uz-Cyrl' | 'ru'): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return `${formatDay(tashkentDate(date), lang)}, ${tashkentTime(date)}`;
}

const MONTHS: Record<'uz' | 'uz-Cyrl' | 'ru', string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  'uz-Cyrl': ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};

/** "15 dekabr" from a local date. */
export function formatDay(localDate: string, lang: 'uz' | 'uz-Cyrl' | 'ru'): string {
  const [, mo, d] = localDate.split('-').map(Number);
  return `${d} ${MONTHS[lang][mo! - 1]}`;
}
