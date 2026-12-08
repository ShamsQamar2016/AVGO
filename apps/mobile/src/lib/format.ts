import { carLabel, findRegion, localize, type CompatDto, type Lang } from '@garago/shared';
import { Linking } from 'react-native';

/** "Chevrolet Cobalt 2013–2023", "Kia K5 2020+". */
export function compatLabel(c: CompatDto): string {
  const years =
    c.yearFrom && c.yearTo
      ? c.yearFrom === c.yearTo
        ? String(c.yearFrom)
        : `${c.yearFrom}–${c.yearTo}`
      : c.yearFrom
        ? `${c.yearFrom}+`
        : c.yearTo
          ? `–${c.yearTo}`
          : '';
  return [carLabel(c.makeSlug, c.modelSlug) || c.makeSlug, years].filter(Boolean).join(' ');
}

/** "address, region", leaving out the parts the address already names. */
export function fullAddress(address: string, extra: Array<string | null | undefined | false>): string {
  const lower = address.toLowerCase();
  const parts = extra.filter((part): part is string => !!part && !lower.includes(part.toLowerCase()));
  return [address, ...parts].join(', ');
}

export function regionName(slug: string | null | undefined, lang: Lang): string | null {
  const region = findRegion(slug);
  return region ? localize(region.name, lang) : null;
}

/** True for API "not found" answers (a deleted listing, a wrong link). */
export function isNotFound(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status === 404 || status === 400;
}

/** "1250000" → "1 250 000" while typing a price. */
export const groupDigits = (value: string) => value.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export const parseDigits = (value: string) => Number(value.replace(/\D/g, '')) || 0;

export function callPhone(phone: string) {
  void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
}

export function openTelegram(username: string) {
  void Linking.openURL(`https://t.me/${username.replace(/^@/, '')}`);
}

/**
 * A route in Yandex Maps (the map people use in Uzbekistan) from the current position. The https link opens
 * the Yandex Maps app when it is installed and the browser otherwise, with no app-scheme setup.
 */
export function openRoute(lat: number, lng: number) {
  void Linking.openURL(`https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`);
}

/** A point on Yandex Maps, to check where a business will be shown. */
export function openMapPoint(lat: number, lng: number) {
  void Linking.openURL(`https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map`);
}
