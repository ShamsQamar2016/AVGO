/**
 * Demo data for development and presentations: customers, Tashkent and Samarkand businesses,
 * services with prices, parts with car compatibility, bookings, orders, reviews and part requests.
 *
 *   npm run db:seed              fills the database once (skipped when the demo data is there)
 *   npm run db:seed -- --reset   wipes ALL data first (never in production); see src/cli/seed.ts
 *
 * Demo accounts use phones in the +998 90 000 xx xx range; sign in with the SMS dev code.
 * Admin rights are not seeded: they come from ADMIN_PHONES when an admin signs in.
 */
import { addDays, DEFAULT_WORKING_HOURS, tashkentDate, tashkentToUtc, weekdayOf, type WorkingHours } from '@avgo/shared';
import { eq, sql } from 'drizzle-orm';
import { listingSearchText } from '../lib/search';
import { recomputeRating, refreshBusinessSearch } from '../routes/businesses';
import type { Db } from './index';
import * as t from './schema';

type Condition = 'new' | 'used' | 'refurbished';

export const DEMO_USERS = {
  aziz: { phone: '+998900000011', name: 'Aziz' },
  dilnoza: { phone: '+998900000012', name: 'Dilnoza' },
  javohir: { phone: '+998900000013', name: 'Javohir' },
  nodira: { phone: '+998900000014', name: 'Nodira' },
  bekzod: { phone: '+998900000015', name: 'Bekzod' },
  sardor: { phone: '+998900000021', name: 'Sardor' },
  rustam: { phone: '+998900000022', name: 'Rustam' },
  jasur: { phone: '+998900000023', name: 'Jasur' },
  otabek: { phone: '+998900000024', name: 'Otabek' },
  nodir: { phone: '+998900000025', name: 'Nodir' },
  behruz: { phone: '+998900000026', name: 'Behruz' },
  sherzod: { phone: '+998900000027', name: 'Sherzod' },
} as const;
type UserKey = keyof typeof DEMO_USERS;

interface DemoOffering {
  categorySlug: string;
  name: string;
  description?: string;
  priceFrom?: number;
  priceTo?: number;
  durationMin?: number;
}

interface DemoBusiness {
  owner: UserKey;
  slug: string;
  name: string;
  description: string;
  sellsParts: boolean;
  providesServices: boolean;
  phone: string;
  address: string;
  regionSlug: string;
  district?: string;
  lat: number;
  lng: number;
  workingHours?: WorkingHours;
  bays?: number;
  isVerified?: boolean;
  daysAgo: number;
  offerings?: DemoOffering[];
}

const EVERY_DAY = (open: string, close: string): WorkingHours => ({
  mon: [open, close],
  tue: [open, close],
  wed: [open, close],
  thu: [open, close],
  fri: [open, close],
  sat: [open, close],
  sun: [open, close],
});

const BUSINESSES = {
  detal: {
    owner: 'sardor',
    slug: 'avto-detal-chilonzor',
    name: 'Avto Detal Chilonzor',
    description:
      "Chevrolet va Daewoo avtomobillari uchun original va sifatli analog ehtiyot qismlar. Toshkent bo'ylab yetkazib berish, har bir qismga kafolat.",
    sellsParts: true,
    providesServices: false,
    phone: '+998900000121',
    address: "Chilonzor tumani, Bunyodkor shoh ko'chasi, 12",
    regionSlug: 'toshkent-sh',
    district: 'Chilonzor',
    lat: 41.2756,
    lng: 69.2034,
    workingHours: { ...DEFAULT_WORKING_HOURS, sun: ['10:00', '16:00'] },
    isVerified: true,
    daysAgo: 60,
  },
  motor: {
    owner: 'rustam',
    slug: 'motor-servis-yunusobod',
    name: 'Motor Servis Yunusobod',
    description:
      "Kompyuter diagnostikasi, dvigatel va yurish qismi ta'miri. Tajribali ustalar, bajarilgan ishga kafolat beramiz.",
    sellsParts: false,
    providesServices: true,
    phone: '+998900000122',
    address: "Yunusobod tumani, Amir Temur shoh ko'chasi, 108",
    regionSlug: 'toshkent-sh',
    district: 'Yunusobod',
    lat: 41.365,
    lng: 69.285,
    bays: 4,
    isVerified: true,
    daysAgo: 55,
    offerings: [
      { categorySlug: 'diagnostics', name: 'Kompyuter diagnostikasi', priceFrom: 100_000, priceTo: 150_000, durationMin: 30 },
      { categorySlug: 'oil-change', name: 'Moy va filtr almashtirish (ish haqi)', priceFrom: 50_000, durationMin: 30 },
      { categorySlug: 'brake-service', name: 'Tormoz kolodkalarini almashtirish', priceFrom: 80_000, priceTo: 120_000, durationMin: 60 },
      {
        categorySlug: 'suspension-repair',
        name: "Yurish qismi diagnostikasi va ta'miri",
        priceFrom: 150_000,
        priceTo: 600_000,
        durationMin: 120,
      },
      {
        categorySlug: 'engine-repair',
        name: "Dvigatel kapital ta'miri",
        description: "Narx dvigatel turiga va ehtiyot qismlarga bog'liq; avval diagnostika qilinadi.",
        priceFrom: 3_000_000,
        priceTo: 7_000_000,
        durationMin: 480,
      },
      { categorySlug: 'electrician', name: 'Avtoelektrik xizmatlari', priceFrom: 100_000, priceTo: 400_000, durationMin: 60 },
    ],
  },
  shina: {
    owner: 'jasur',
    slug: 'tez-shina-va-moyka',
    name: 'Tez Shina va Moyka',
    description: "Shina montaj, balansirovka, razval va avtomoyka. Navbat kutmaslik uchun oldindan yoziling.",
    sellsParts: false,
    providesServices: true,
    phone: '+998900000123',
    address: "Mirzo Ulug'bek tumani, Mustaqillik shoh ko'chasi, 75",
    regionSlug: 'toshkent-sh',
    district: "Mirzo Ulug'bek",
    lat: 41.326,
    lng: 69.334,
    workingHours: EVERY_DAY('08:00', '21:00'),
    bays: 3,
    daysAgo: 40,
    offerings: [
      { categorySlug: 'tire-service', name: "Shina montaj (4 g'ildirak)", priceFrom: 80_000, priceTo: 120_000, durationMin: 40 },
      { categorySlug: 'tire-service', name: "Balansirovka (4 g'ildirak)", priceFrom: 60_000, priceTo: 80_000, durationMin: 30 },
      { categorySlug: 'alignment', name: 'Razval-sxojdeniye', priceFrom: 150_000, durationMin: 60 },
      { categorySlug: 'car-wash', name: 'Kuzov va salon yuvish', priceFrom: 60_000, priceTo: 90_000, durationMin: 40 },
      { categorySlug: 'detailing', name: 'Salonni kimyoviy tozalash', priceFrom: 400_000, priceTo: 700_000, durationMin: 240 },
    ],
  },
  usta: {
    owner: 'otabek',
    slug: 'usta-avto-markaz',
    name: 'Usta Avto Markaz',
    description: "Ehtiyot qismlar do'koni va servis bir joyda: kerakli qismni topamiz va o'zimiz o'rnatib beramiz.",
    sellsParts: true,
    providesServices: true,
    phone: '+998900000124',
    address: "Sergeli tumani, Yangi Sergeli ko'chasi, 5",
    regionSlug: 'toshkent-sh',
    district: 'Sergeli',
    lat: 41.226,
    lng: 69.219,
    bays: 2,
    isVerified: true,
    daysAgo: 35,
    offerings: [
      { categorySlug: 'brake-service', name: "Tormoz tizimi ta'miri", priceFrom: 100_000, priceTo: 300_000, durationMin: 60 },
      { categorySlug: 'ac-service', name: "Konditsionerga freon to'ldirish", priceFrom: 200_000, priceTo: 300_000, durationMin: 60 },
      {
        categorySlug: 'transmission-repair',
        name: "Mexanik karobka ta'miri",
        priceFrom: 800_000,
        priceTo: 2_500_000,
        durationMin: 360,
      },
      { categorySlug: 'oil-change', name: 'Moy almashtirish (ish haqi)', priceFrom: 40_000, durationMin: 30 },
    ],
  },
  gaz: {
    owner: 'nodir',
    slug: 'metan-gaz-servis',
    name: 'Metan Gaz Servis',
    description:
      "Metan va propan gaz uskunalarini o'rnatish, sozlash va ta'mirlash. Ballonlar va reduktorlar sotuvda.",
    sellsParts: true,
    providesServices: true,
    phone: '+998900000125',
    address: "Yashnobod tumani, Mahtumquli ko'chasi, 34",
    regionSlug: 'toshkent-sh',
    district: 'Yashnobod',
    lat: 41.29,
    lng: 69.33,
    bays: 2,
    daysAgo: 12,
    offerings: [
      {
        categorySlug: 'gas-equipment',
        name: "Metan uskunasini o'rnatish (to'liq komplekt)",
        priceFrom: 4_500_000,
        priceTo: 6_500_000,
        durationMin: 300,
      },
      { categorySlug: 'gas-equipment', name: 'Gaz uskunasini sozlash', priceFrom: 100_000, priceTo: 200_000, durationMin: 60 },
    ],
  },
  samarqand: {
    owner: 'behruz',
    slug: 'samarqand-avto-servis',
    name: 'Samarqand Avto Servis',
    description: "Samarqand shahrida diagnostika, moy almashtirish va kuzov ta'miri.",
    sellsParts: false,
    providesServices: true,
    phone: '+998900000126',
    address: "Samarqand shahri, Rudakiy ko'chasi, 150",
    regionSlug: 'samarqand',
    lat: 39.66,
    lng: 66.944,
    bays: 3,
    daysAgo: 45,
    offerings: [
      { categorySlug: 'diagnostics', name: 'Kompyuter diagnostikasi', priceFrom: 80_000, priceTo: 120_000, durationMin: 30 },
      { categorySlug: 'oil-change', name: 'Moy almashtirish', priceFrom: 40_000, durationMin: 30 },
      { categorySlug: 'body-paint', name: "Kuzov bo'yash (1 detal)", priceFrom: 600_000, priceTo: 1_200_000, durationMin: 480 },
    ],
  },
  olmazor: {
    owner: 'sherzod',
    slug: 'avto-qismlar-olmazor',
    name: 'Avto Qismlar Olmazor',
    description:
      "Kia, Hyundai, BYD va Chery avtomobillari uchun ehtiyot qismlar. Omborda yo'q qismlarni buyurtma asosida 3–5 kunda keltiramiz.",
    sellsParts: true,
    providesServices: false,
    phone: '+998900000127',
    address: "Olmazor tumani, Qorasaroy ko'chasi, 220",
    regionSlug: 'toshkent-sh',
    district: 'Olmazor',
    lat: 41.348,
    lng: 69.212,
    daysAgo: 25,
  },
} satisfies Record<string, DemoBusiness>;
type BusinessKey = keyof typeof BUSINESSES;

interface DemoListing {
  key?: string;
  business: BusinessKey;
  title: string;
  description: string;
  categorySlug: string;
  condition: Condition;
  price: number;
  isNegotiable?: boolean;
  brand?: string;
  stock?: number;
  isUniversal?: boolean;
  compat?: Array<{ makeSlug: string; modelSlug?: string; yearFrom?: number; yearTo?: number }>;
  daysAgo: number;
  views?: number;
}

const LISTINGS: DemoListing[] = [
  {
    key: 'pads',
    business: 'detal',
    title: 'Old tormoz kolodkalari — Cobalt, Nexia 3',
    description:
      "Old g'ildiraklar uchun tormoz kolodkalari to'plami (4 dona). Shovqinsiz ishlaydi, chang kam chiqaradi. Kafolat 6 oy.",
    categorySlug: 'brakes',
    condition: 'new',
    price: 180_000,
    stock: 12,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012 },
      { makeSlug: 'chevrolet', modelSlug: 'nexia-3', yearFrom: 2016, yearTo: 2021 },
    ],
    daysAgo: 2,
    views: 142,
  },
  {
    key: 'oilFilter',
    business: 'detal',
    title: 'Moy filtri — Gentra, Lacetti, Cobalt',
    description: "Yuqori sifatli moy filtri. Har 8–10 ming km da almashtirish tavsiya etiladi.",
    categorySlug: 'filters',
    condition: 'new',
    price: 45_000,
    brand: 'Mann-Filter',
    stock: 40,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'gentra', yearFrom: 2013 },
      { makeSlug: 'chevrolet', modelSlug: 'lacetti', yearFrom: 2004, yearTo: 2013 },
      { makeSlug: 'chevrolet', modelSlug: 'cobalt', yearFrom: 2012 },
    ],
    daysAgo: 9,
    views: 87,
  },
  {
    key: 'shocks',
    business: 'detal',
    title: 'Old amortizatorlar — Spark (juft)',
    description: "Old amortizatorlar, 2 dona. Gazomoy turi, yo'llarimiz uchun mustahkam.",
    categorySlug: 'suspension',
    condition: 'new',
    price: 520_000,
    stock: 6,
    compat: [{ makeSlug: 'chevrolet', modelSlug: 'spark', yearFrom: 2010 }],
    daysAgo: 4,
    views: 64,
  },
  {
    business: 'detal',
    title: 'Generator — Damas, Labo',
    description: "Qayta tiklangan generator, sinovdan o'tgan. Kafolat 3 oy.",
    categorySlug: 'electrical',
    condition: 'refurbished',
    price: 650_000,
    stock: 2,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'damas' },
      { makeSlug: 'chevrolet', modelSlug: 'labo' },
      { makeSlug: 'daewoo', modelSlug: 'damas' },
    ],
    daysAgo: 14,
    views: 39,
  },
  {
    business: 'detal',
    title: 'Radiator — Nexia 3, Cobalt',
    description: 'Alyuminiy sovutish radiatori. Original o‘lchamda, o‘rnatishga tayyor.',
    categorySlug: 'cooling',
    condition: 'new',
    price: 540_000,
    stock: 5,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'nexia-3' },
      { makeSlug: 'chevrolet', modelSlug: 'cobalt' },
    ],
    daysAgo: 20,
    views: 51,
  },
  {
    business: 'detal',
    title: "Svechalar to'plami (4 dona) — Cobalt, Gentra",
    description: "O't oldirish svechalari, 4 dona. Har 30 ming km da almashtiring.",
    categorySlug: 'engine',
    condition: 'new',
    price: 120_000,
    brand: 'NGK',
    stock: 25,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'cobalt' },
      { makeSlug: 'chevrolet', modelSlug: 'gentra' },
    ],
    daysAgo: 6,
    views: 73,
  },
  {
    business: 'detal',
    title: 'Chap old fara — Malibu 2',
    description: "Ishlatilgan, holati a'lo, oynasi tirnalmagan. Kronshteynlari butun.",
    categorySlug: 'lighting',
    condition: 'used',
    price: 1_200_000,
    isNegotiable: true,
    compat: [{ makeSlug: 'chevrolet', modelSlug: 'malibu-2', yearFrom: 2016 }],
    daysAgo: 3,
    views: 95,
  },
  {
    business: 'detal',
    title: "Old bamper — Gentra (bo'yalmagan)",
    description: "Yangi old bamper, bo'yalmagan holda. Bo'yash xizmatini tavsiya qilamiz.",
    categorySlug: 'body',
    condition: 'new',
    price: 750_000,
    stock: 3,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'gentra' },
      { makeSlug: 'ravon', modelSlug: 'gentra' },
    ],
    daysAgo: 11,
    views: 44,
  },
  {
    business: 'olmazor',
    title: 'Old tormoz disklari — Kia K5 (juft)',
    description: "Ventilyatsiyali tormoz disklari, 2 dona. Kolodka bilan birga olsangiz chegirma.",
    categorySlug: 'brakes',
    condition: 'new',
    price: 1_150_000,
    stock: 4,
    compat: [{ makeSlug: 'kia', modelSlug: 'k5', yearFrom: 2020 }],
    daysAgo: 5,
    views: 58,
  },
  {
    business: 'olmazor',
    title: 'Salon filtri — BYD Song Plus',
    description: "Ko'mirli salon filtri: chang va hidlarni ushlaydi.",
    categorySlug: 'filters',
    condition: 'new',
    price: 95_000,
    stock: 15,
    compat: [{ makeSlug: 'byd', modelSlug: 'song-plus', yearFrom: 2021 }],
    daysAgo: 1,
    views: 31,
  },
  {
    business: 'olmazor',
    title: 'LED fara (o‘ng) — Hyundai Elantra',
    description: 'Ishlatilgan, ishlashi tekshirilgan. Rasmdagi holatda.',
    categorySlug: 'lighting',
    condition: 'used',
    price: 2_300_000,
    isNegotiable: true,
    compat: [{ makeSlug: 'hyundai', modelSlug: 'elantra', yearFrom: 2021 }],
    daysAgo: 8,
    views: 66,
  },
  {
    business: 'olmazor',
    title: 'Havo filtri — Chery Tiggo 7 Pro',
    description: 'Dvigatel havo filtri. Har 15 ming km da almashtirish tavsiya etiladi.',
    categorySlug: 'filters',
    condition: 'new',
    price: 110_000,
    stock: 10,
    compat: [{ makeSlug: 'chery', modelSlug: 'tiggo-7-pro' }],
    daysAgo: 7,
    views: 22,
  },
  {
    business: 'usta',
    title: 'Motor moyi 5W-30 sintetik, 4 litr',
    description: "To'liq sintetik motor moyi. Benzin va gaz dvigatellari uchun.",
    categorySlug: 'oils',
    condition: 'new',
    price: 320_000,
    stock: 30,
    isUniversal: true,
    daysAgo: 10,
    views: 120,
  },
  {
    business: 'usta',
    title: 'Akkumulyator 60 Ah',
    description: "Texnik xizmat talab qilmaydigan akkumulyator. Eski akkumulyatoringizni hisobga olib chegirma qilamiz.",
    categorySlug: 'battery',
    condition: 'new',
    price: 950_000,
    stock: 8,
    isUniversal: true,
    daysAgo: 13,
    views: 77,
  },
  {
    business: 'usta',
    title: 'Konditsioner kompressori — Cobalt',
    description: "Ishlatilgan, sinovdan o'tgan. O'rnatish va freon to'ldirish xizmati bilan.",
    categorySlug: 'ac',
    condition: 'used',
    price: 1_800_000,
    isNegotiable: true,
    compat: [{ makeSlug: 'chevrolet', modelSlug: 'cobalt' }],
    daysAgo: 16,
    views: 48,
  },
  {
    business: 'usta',
    title: 'Rul reykasi — Lacetti, Gentra',
    description: 'Qayta tiklangan rul reykasi. Kafolat 6 oy, o‘rnatib beramiz.',
    categorySlug: 'steering',
    condition: 'refurbished',
    price: 1_500_000,
    stock: 2,
    compat: [
      { makeSlug: 'chevrolet', modelSlug: 'lacetti' },
      { makeSlug: 'chevrolet', modelSlug: 'gentra' },
    ],
    daysAgo: 18,
    views: 35,
  },
  {
    business: 'usta',
    title: "Qishki shina 185/65 R15 (4 dona)",
    description: "Yangi qishki shinalar to'plami. Montaj va balansirovka bilan birga.",
    categorySlug: 'tires-wheels',
    condition: 'new',
    price: 2_600_000,
    stock: 6,
    isUniversal: true,
    daysAgo: 4,
    views: 101,
  },
  {
    business: 'gaz',
    title: 'Metan ballon 80 litr',
    description: "Sertifikatlangan metan ballon. O'rnatish xizmati alohida.",
    categorySlug: 'gas-equipment',
    condition: 'new',
    price: 3_200_000,
    stock: 4,
    isUniversal: true,
    daysAgo: 6,
    views: 54,
  },
  {
    business: 'gaz',
    title: 'Metan reduktori',
    description: 'Gaz reduktori, barcha keng tarqalgan metan uskunalariga mos.',
    categorySlug: 'gas-equipment',
    condition: 'new',
    price: 850_000,
    stock: 7,
    isUniversal: true,
    daysAgo: 9,
    views: 29,
  },
];

interface DemoReview {
  business: BusinessKey;
  author: UserKey;
  rating: number;
  text: string;
  daysAgo: number;
  /** Service businesses get a completed booking with this offering; parts sellers a completed order. */
  offering?: string;
  listing?: string;
  reply?: string;
}

const REVIEWS: DemoReview[] = [
  {
    business: 'motor',
    author: 'aziz',
    rating: 5,
    text: "Diagnostikani tez va tushunarli qilishdi, narxi ham ma'qul.",
    daysAgo: 10,
    offering: 'Kompyuter diagnostikasi',
  },
  {
    business: 'motor',
    author: 'javohir',
    rating: 5,
    text: 'Kolodkalarni bir soatda almashtirib berishdi. Rahmat!',
    daysAgo: 18,
    offering: 'Tormoz kolodkalarini almashtirish',
  },
  {
    business: 'motor',
    author: 'nodira',
    rating: 4,
    text: "Ish sifati yaxshi, lekin biroz kutishga to'g'ri keldi.",
    daysAgo: 25,
    offering: "Yurish qismi diagnostikasi va ta'miri",
    reply: 'Rahmat! Navbatni tezlashtirish ustida ishlayapmiz.',
  },
  {
    business: 'shina',
    author: 'dilnoza',
    rating: 5,
    text: "Moyka a'lo, salon top-toza bo'ldi.",
    daysAgo: 5,
    offering: 'Kuzov va salon yuvish',
  },
  {
    business: 'shina',
    author: 'bekzod',
    rating: 4,
    text: "Balansirovka yaxshi, narxi o'rtacha.",
    daysAgo: 12,
    offering: "Balansirovka (4 g'ildirak)",
  },
  {
    business: 'usta',
    author: 'javohir',
    rating: 5,
    text: "Kerakli qismni topib, o'zlari o'rnatib berishdi. Juda qulay.",
    daysAgo: 8,
    offering: "Tormoz tizimi ta'miri",
  },
  {
    business: 'samarqand',
    author: 'nodira',
    rating: 5,
    text: 'Samarqanddagi eng ishonchli servislardan biri.',
    daysAgo: 20,
    offering: 'Kompyuter diagnostikasi',
  },
  {
    business: 'detal',
    author: 'aziz',
    rating: 5,
    text: 'Kolodkalar sifatli, yetkazib berish tez bo‘ldi.',
    daysAgo: 6,
    listing: 'pads',
  },
  {
    business: 'detal',
    author: 'bekzod',
    rating: 4,
    text: "Filtrlar arzon, lekin qadog'i biroz shikastlangan edi.",
    daysAgo: 15,
    listing: 'oilFilter',
    reply: "Uzr so'raymiz, qadoqlashni yaxshiladik.",
  },
];

const DEMO_MARKER_SLUG = BUSINESSES.motor.slug;

export interface SeedSummary {
  users: number;
  businesses: number;
  listings: number;
  bookings: number;
  orders: number;
  reviews: number;
  requests: number;
}

/** Inserts the demo data. Expects a migrated database; skips when the demo data is already there. */
export async function seedDemo(db: Db, now: Date = new Date()): Promise<SeedSummary | null> {
  const [existing] = await db.select({ id: t.businesses.id }).from(t.businesses).where(eq(t.businesses.slug, DEMO_MARKER_SLUG));
  if (existing) return null;

  const today = tashkentDate(now);
  const day = (offset: number, time = '10:00') => tashkentToUtc(addDays(today, offset), time);
  const ago = (days: number, hours = 0) => new Date(now.getTime() - days * 86_400_000 - hours * 3_600_000);

  return db.transaction(async (tx) => {
    /* ---- users and their cars ---- */
    const userIds = {} as Record<UserKey, string>;
    for (const [key, u] of Object.entries(DEMO_USERS) as Array<[UserKey, (typeof DEMO_USERS)[UserKey]]>) {
      const [row] = await tx
        .insert(t.users)
        .values({ phone: u.phone, name: u.name, lang: 'uz', createdAt: ago(70) })
        .onConflictDoUpdate({ target: t.users.phone, set: { name: sql`coalesce(${t.users.name}, excluded.name)` } })
        .returning({ id: t.users.id });
      userIds[key] = row!.id;
    }
    await tx.insert(t.vehicles).values([
      { userId: userIds.aziz, makeSlug: 'chevrolet', modelSlug: 'cobalt', year: 2021, plate: '01 A 123 BC', nickname: 'Oq Cobalt' },
      { userId: userIds.dilnoza, makeSlug: 'chevrolet', modelSlug: 'spark', year: 2019 },
      { userId: userIds.nodira, makeSlug: 'byd', modelSlug: 'song-plus', year: 2023 },
    ]);

    /* ---- businesses and services ---- */
    const bizIds = {} as Record<BusinessKey, string>;
    const offeringIds = new Map<string, { id: string; name: string; categorySlug: string; durationMin: number }>();
    for (const [key, b] of Object.entries(BUSINESSES) as Array<[BusinessKey, DemoBusiness]>) {
      const [row] = await tx
        .insert(t.businesses)
        .values({
          ownerId: userIds[b.owner],
          slug: b.slug,
          name: b.name,
          description: b.description,
          sellsParts: b.sellsParts,
          providesServices: b.providesServices,
          phone: b.phone,
          address: b.address,
          regionSlug: b.regionSlug,
          district: b.district ?? null,
          lat: b.lat,
          lng: b.lng,
          workingHours: b.workingHours ?? DEFAULT_WORKING_HOURS,
          bays: b.bays ?? 1,
          isVerified: b.isVerified ?? false,
          createdAt: ago(b.daysAgo),
        })
        .returning({ id: t.businesses.id });
      bizIds[key] = row!.id;
      for (const o of b.offerings ?? []) {
        const [offering] = await tx
          .insert(t.serviceOfferings)
          .values({
            businessId: row!.id,
            categorySlug: o.categorySlug,
            name: o.name,
            description: o.description ?? null,
            priceFrom: o.priceFrom ?? null,
            priceTo: o.priceTo ?? null,
            durationMin: o.durationMin ?? 60,
          })
          .returning();
        offeringIds.set(`${key}:${o.name}`, offering!);
      }
      await refreshBusinessSearch(tx, row!.id);
    }

    /* ---- parts ---- */
    const listingIds = new Map<string, { id: string; title: string; price: number; business: BusinessKey }>();
    for (const l of LISTINGS) {
      const compat = l.compat ?? [];
      const [row] = await tx
        .insert(t.listings)
        .values({
          businessId: bizIds[l.business],
          title: l.title,
          description: l.description,
          categorySlug: l.categorySlug,
          condition: l.condition,
          price: l.price,
          isNegotiable: l.isNegotiable ?? false,
          brand: l.brand ?? null,
          stock: l.stock ?? 1,
          isUniversal: l.isUniversal ?? false,
          views: l.views ?? 0,
          searchText: listingSearchText({
            title: l.title,
            description: l.description,
            categorySlug: l.categorySlug,
            brand: l.brand,
            isUniversal: l.isUniversal ?? false,
            compat,
          }),
          createdAt: ago(l.daysAgo, 3),
          updatedAt: ago(l.daysAgo, 3),
        })
        .returning({ id: t.listings.id });
      if (compat.length) {
        await tx.insert(t.listingCompat).values(
          compat.map((c) => ({
            listingId: row!.id,
            makeSlug: c.makeSlug,
            modelSlug: c.modelSlug ?? null,
            yearFrom: c.yearFrom ?? null,
            yearTo: c.yearTo ?? null,
          })),
        );
      }
      if (l.key) listingIds.set(l.key, { id: row!.id, title: l.title, price: l.price, business: l.business });
    }

    /* ---- finished visits and purchases with reviews ---- */
    let bookingCount = 0;
    let orderCount = 0;
    for (const r of REVIEWS) {
      let bookingId: string | null = null;
      let orderId: string | null = null;
      if (r.offering) {
        const offering = offeringIds.get(`${r.business}:${r.offering}`);
        if (!offering) throw new Error(`Unknown demo offering ${r.business}:${r.offering}`);
        const startsAt = day(-r.daysAgo, '11:00');
        const [booking] = await tx
          .insert(t.bookings)
          .values({
            businessId: bizIds[r.business],
            customerId: userIds[r.author],
            offeringId: offering.id,
            offeringName: offering.name,
            offeringCategory: offering.categorySlug,
            startsAt,
            endsAt: new Date(startsAt.getTime() + offering.durationMin * 60_000),
            status: 'completed',
            createdAt: ago(r.daysAgo + 2),
          })
          .returning({ id: t.bookings.id });
        bookingId = booking!.id;
        bookingCount++;
      } else if (r.listing) {
        const listing = listingIds.get(r.listing);
        if (!listing) throw new Error(`Unknown demo listing ${r.listing}`);
        const [order] = await tx
          .insert(t.orders)
          .values({
            listingId: listing.id,
            listingTitle: listing.title,
            businessId: bizIds[listing.business],
            customerId: userIds[r.author],
            quantity: 1,
            unitPrice: listing.price,
            total: listing.price,
            status: 'completed',
            stockReserved: true,
            createdAt: ago(r.daysAgo + 1),
          })
          .returning({ id: t.orders.id });
        orderId = order!.id;
        orderCount++;
      }
      await tx.insert(t.reviews).values({
        businessId: bizIds[r.business],
        authorId: userIds[r.author],
        bookingId,
        orderId,
        rating: r.rating,
        text: r.text,
        reply: r.reply ?? null,
        repliedAt: r.reply ? ago(r.daysAgo - 1) : null,
        createdAt: ago(r.daysAgo, -6),
      });
    }
    for (const id of Object.values(bizIds)) await recomputeRating(tx, id);

    /* ---- upcoming visits ---- */
    const nextOpenDay = (hours: WorkingHours) => {
      for (let i = 1; i <= 7; i++) if (hours[weekdayOf(addDays(today, i))]) return i;
      return 1;
    };
    const diagnostics = offeringIds.get('motor:Kompyuter diagnostikasi')!;
    const motorDay = nextOpenDay(DEFAULT_WORKING_HOURS);
    const motorStart = day(motorDay, '11:00');
    const wash = offeringIds.get('shina:Kuzov va salon yuvish')!;
    const washStart = day(1, '18:00');
    await tx.insert(t.bookings).values([
      {
        businessId: bizIds.motor,
        customerId: userIds.aziz,
        offeringId: diagnostics.id,
        offeringName: diagnostics.name,
        offeringCategory: diagnostics.categorySlug,
        startsAt: motorStart,
        endsAt: new Date(motorStart.getTime() + diagnostics.durationMin * 60_000),
        status: 'pending',
        vehicleLabel: 'Chevrolet Cobalt 2021',
        customerNote: "Dvigatel chirog'i yonib turibdi.",
        createdAt: ago(0, 2),
      },
      {
        businessId: bizIds.shina,
        customerId: userIds.dilnoza,
        offeringId: wash.id,
        offeringName: wash.name,
        offeringCategory: wash.categorySlug,
        startsAt: washStart,
        endsAt: new Date(washStart.getTime() + wash.durationMin * 60_000),
        status: 'confirmed',
        vehicleLabel: 'Chevrolet Spark 2019',
        createdAt: ago(1),
      },
    ]);
    bookingCount += 2;

    /* ---- a fresh order waiting for the seller ---- */
    const shocks = listingIds.get('shocks')!;
    await tx.insert(t.orders).values({
      listingId: shocks.id,
      listingTitle: shocks.title,
      businessId: bizIds[shocks.business],
      customerId: userIds.dilnoza,
      quantity: 1,
      unitPrice: shocks.price,
      total: shocks.price,
      status: 'new',
      delivery: 'delivery',
      address: 'Chilonzor tumani, 9-kvartal, 14-uy',
      customerNote: 'Kechqurun soat 18:00 dan keyin yetkazing.',
      createdAt: ago(0, 1),
    });
    orderCount++;

    /* ---- part requests ("who has this part?") with offers ---- */
    const requests = await tx
      .insert(t.partRequests)
      .values([
        {
          customerId: userIds.aziz,
          title: 'Cobalt uchun orqa chap fonar kerak',
          description: 'Asl yoki sifatli analog bo‘lsa ham bo‘ladi.',
          makeSlug: 'chevrolet',
          modelSlug: 'cobalt',
          year: 2021,
          categorySlug: 'lighting',
          regionSlug: 'toshkent-sh',
          expiresAt: new Date(ago(1).getTime() + 7 * 86_400_000),
          createdAt: ago(1),
        },
        {
          customerId: userIds.javohir,
          title: 'Nexia 3 uchun generator kerak',
          makeSlug: 'chevrolet',
          modelSlug: 'nexia-3',
          year: 2018,
          categorySlug: 'electrical',
          regionSlug: 'toshkent-sh',
          expiresAt: new Date(ago(0, 3).getTime() + 7 * 86_400_000),
          createdAt: ago(0, 3),
        },
        {
          customerId: userIds.nodira,
          title: 'BYD Song Plus old bamperi',
          description: 'Rangi oq. Yetkazib berish kerak.',
          makeSlug: 'byd',
          modelSlug: 'song-plus',
          year: 2023,
          categorySlug: 'body',
          regionSlug: 'toshkent-sh',
          expiresAt: new Date(ago(2).getTime() + 7 * 86_400_000),
          createdAt: ago(2),
        },
      ])
      .returning({ id: t.partRequests.id });
    await tx.insert(t.offers).values([
      {
        requestId: requests[0]!.id,
        businessId: bizIds.detal,
        price: 450_000,
        condition: 'used',
        note: "Asl, ishlatilgan, holati yaxshi. Bugun olib ketishingiz mumkin.",
        createdAt: ago(0, 20),
      },
      {
        requestId: requests[2]!.id,
        businessId: bizIds.olmazor,
        price: 2_900_000,
        condition: 'new',
        note: 'Buyurtma asosida 4 kunda keltiramiz.',
        createdAt: ago(1, 5),
      },
    ]);

    return {
      users: Object.keys(userIds).length,
      businesses: Object.keys(bizIds).length,
      listings: LISTINGS.length,
      bookings: bookingCount,
      orders: orderCount,
      reviews: REVIEWS.length,
      requests: requests.length,
    };
  });
}

/** Removes every row from every table (keeps the schema and migration history). */
export async function wipeAllData(db: Db): Promise<void> {
  await db.execute(sql`
    truncate table
      users, otp_codes, login_tokens, media, media_files, vehicles, businesses, service_offerings, bookings,
      listings, listing_compat, orders, part_requests, offers, reviews, notifications, ai_usage
    restart identity cascade
  `);
}
