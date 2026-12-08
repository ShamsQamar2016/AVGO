import type { Lang } from '../constants/localized';

const CURRENCY: Record<Lang, string> = { uz: "so'm", 'uz-Cyrl': 'сўм', ru: 'сум' };

/** 12500000 → "12 500 000 so'm" (non-breaking spaces between groups). */
export function formatPrice(amount: number | null | undefined, lang: Lang = 'uz'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '';
  const grouped = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return `${grouped}\u00a0${CURRENCY[lang]}`;
}

/** Compact form for chips: 1 250 000 → "1,25 mln". */
export function formatPriceShort(amount: number, lang: Lang = 'uz'): string {
  const mln = lang === 'ru' ? 'млн' : lang === 'uz-Cyrl' ? 'млн' : 'mln';
  const thousand = lang === 'ru' ? 'тыс' : lang === 'uz-Cyrl' ? 'минг' : 'ming';
  if (amount >= 1_000_000) {
    // toFixed(2) always has decimals, so stripping trailing zeros never touches the integer part.
    const value = (amount / 1_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${value}\u00a0${mln}`;
  }
  if (amount >= 1000) return `${Math.round(amount / 1000)}\u00a0${thousand}`;
  return String(amount);
}

/**
 * Normalizes an Uzbek phone number to E.164 (+998XXXXXXXXX).
 * Accepts "90 123 45 67", "+998 (90) 123-45-67", "998901234567", "8 90 1234567".
 * Returns null when it is not a 9-digit Uzbek subscriber number.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('998')) digits = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith('8')) digits = digits.slice(1);
  if (digits.length !== 9) return null;
  if (!/^(20|33|50|55|61|62|65|66|67|69|70|71|72|73|74|75|76|77|78|79|88|90|91|93|94|95|97|98|99)/.test(digits)) {
    return null;
  }
  return `+998${digits}`;
}

/** +998901234567 → "+998 90 123 45 67". */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(e164);
  if (!m) return e164;
  return `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
}

/** Masks the middle of a phone for display to third parties: +998 90 *** ** 67. */
export function maskPhone(e164: string | null | undefined): string {
  const formatted = formatPhone(e164);
  return formatted.replace(/^(\+998 \d{2}) \d{3} \d{2}/, '$1 *** **');
}

export function formatRating(value: number | null | undefined): string {
  if (!value) return '—';
  return value.toFixed(1).replace('.', ',');
}

export function formatDistance(km: number | null | undefined, lang: Lang = 'uz'): string {
  if (km === null || km === undefined) return '';
  const unitKm = lang === 'uz' ? 'km' : 'км';
  const unitM = lang === 'uz' ? 'm' : 'м';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)}\u00a0${unitM}`;
  return `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)}\u00a0${unitKm}`;
}

/** Shortens text to `max` characters, ending with an ellipsis when cut. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
