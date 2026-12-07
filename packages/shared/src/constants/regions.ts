import type { Localized } from './localized';

export interface Region {
  slug: string;
  name: Localized;
  /** Approximate center, used when a user has no geolocation. */
  lat: number;
  lng: number;
}

export const REGIONS: readonly Region[] = [
  { slug: 'toshkent-sh', name: { uz: 'Toshkent shahri', ru: 'г. Ташкент' }, lat: 41.2995, lng: 69.2401 },
  { slug: 'toshkent-v', name: { uz: 'Toshkent viloyati', ru: 'Ташкентская область' }, lat: 41.0, lng: 69.36 },
  { slug: 'andijon', name: { uz: 'Andijon', ru: 'Андижан' }, lat: 40.7821, lng: 72.3442 },
  { slug: 'buxoro', name: { uz: 'Buxoro', ru: 'Бухара' }, lat: 39.7681, lng: 64.4556 },
  { slug: 'fargona', name: { uz: "Farg'ona", ru: 'Фергана' }, lat: 40.3864, lng: 71.7864 },
  { slug: 'jizzax', name: { uz: 'Jizzax', ru: 'Джизак' }, lat: 40.1158, lng: 67.8422 },
  { slug: 'qashqadaryo', name: { uz: 'Qashqadaryo', ru: 'Кашкадарья' }, lat: 38.8606, lng: 65.7891 },
  { slug: 'xorazm', name: { uz: 'Xorazm', ru: 'Хорезм' }, lat: 41.55, lng: 60.6333 },
  { slug: 'namangan', name: { uz: 'Namangan', ru: 'Наманган' }, lat: 40.9983, lng: 71.6726 },
  { slug: 'navoiy', name: { uz: 'Navoiy', ru: 'Навои' }, lat: 40.0844, lng: 65.3792 },
  { slug: 'samarqand', name: { uz: 'Samarqand', ru: 'Самарканд' }, lat: 39.6542, lng: 66.9597 },
  { slug: 'surxondaryo', name: { uz: 'Surxondaryo', ru: 'Сурхандарья' }, lat: 37.2242, lng: 67.2783 },
  { slug: 'sirdaryo', name: { uz: 'Sirdaryo', ru: 'Сырдарья' }, lat: 40.4897, lng: 68.7842 },
  { slug: 'qoraqalpogiston', name: { uz: "Qoraqalpog'iston", ru: 'Каракалпакстан' }, lat: 42.4531, lng: 59.6103 },
];

export const REGION_SLUGS = REGIONS.map((r) => r.slug) as [string, ...string[]];

export function findRegion(slug: string | null | undefined): Region | undefined {
  return slug ? REGIONS.find((r) => r.slug === slug) : undefined;
}
