import { z } from 'zod';
import { CAR_MAKES, CAR_YEAR_MAX, CAR_YEAR_MIN } from '../constants/cars';
import { PART_CATEGORY_SLUGS, SERVICE_CATEGORY_SLUGS } from '../constants/categories';
import { LANGS } from '../constants/localized';
import { REGION_SLUGS } from '../constants/regions';
import { normalizePhone } from '../utils/format';
import { DEFAULT_WORKING_HOURS, isValidTime, minutesOf, WEEKDAYS, type WorkingHours } from '../utils/time';

const MAKE_SLUGS = CAR_MAKES.map((m) => m.slug) as [string, ...string[]];

export const langSchema = z.enum(LANGS);
export const regionSchema = z.enum(REGION_SLUGS);
export const partCategorySchema = z.enum(PART_CATEGORY_SLUGS);
export const serviceCategorySchema = z.enum(SERVICE_CATEGORY_SLUGS);
export const makeSchema = z.enum(MAKE_SLUGS);
export const conditionSchema = z.enum(['new', 'used', 'refurbished']);
export const idSchema = z.uuid();

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));
/** For updates: "" or null clears the field (→ null), a missing key leaves it unchanged (→ undefined). */
const clearableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v === undefined ? undefined : v ? v : null));
const yearSchema = z.number().int().min(CAR_YEAR_MIN).max(CAR_YEAR_MAX);
const money = z.number().int().min(0).max(10_000_000_000);

export const phoneSchema = z
  .string()
  .transform((v, ctx) => {
    const phone = normalizePhone(v);
    if (!phone) {
      ctx.addIssue({ code: 'custom', message: 'PHONE_INVALID' });
      return z.NEVER;
    }
    return phone;
  });

/* ---------------------------------- auth ---------------------------------- */

export const otpRequestSchema = z.object({ phone: phoneSchema });
export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(/^\d{6}$/),
  name: optionalText(60),
});
export const telegramWebAppSchema = z.object({ initData: z.string().min(10).max(4096) });
export const updateMeSchema = z.object({
  name: trimmed(1, 60).optional(),
  lang: langSchema.optional(),
});

/* -------------------------------- vehicles -------------------------------- */

export const vehicleSchema = z.object({
  makeSlug: makeSchema,
  modelSlug: z.string().trim().max(60).nullish(),
  year: yearSchema.nullish(),
  vin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-HJ-NPR-Z0-9]{17}$/)
    .nullish()
    .or(z.literal('').transform(() => null)),
  plate: z.string().trim().max(15).nullish(),
  nickname: z.string().trim().max(40).nullish(),
});

/* -------------------------------- business -------------------------------- */

const hoursRange = z
  .tuple([z.string(), z.string()])
  .refine(([open, close]) => isValidTime(open) && isValidTime(close) && minutesOf(open) < minutesOf(close), {
    message: 'Invalid working hours',
  });

export const workingHoursSchema = z.object(
  Object.fromEntries(WEEKDAYS.map((d) => [d, hoursRange.nullable()])) as Record<
    (typeof WEEKDAYS)[number],
    z.ZodNullable<typeof hoursRange>
  >,
) as unknown as z.ZodType<WorkingHours>;

const telegramUsername = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, '').replace(/^https?:\/\/t\.me\//, ''))
  .pipe(z.string().regex(/^[A-Za-z0-9_]{4,32}$/))
  .nullish()
  .or(z.literal('').transform(() => null));

const businessFields = {
  name: trimmed(2, 80),
  description: optionalText(2000),
  sellsParts: z.boolean(),
  providesServices: z.boolean(),
  phone: phoneSchema,
  telegram: telegramUsername,
  address: trimmed(3, 200),
  regionSlug: regionSchema,
  district: optionalText(100),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  workingHours: workingHoursSchema,
  bays: z.number().int().min(1).max(50),
  logoMediaId: idSchema.nullish(),
  photoMediaIds: z.array(idSchema).max(8).optional(),
};

export const businessCreateSchema = z
  .object({
    ...businessFields,
    workingHours: workingHoursSchema.default(DEFAULT_WORKING_HOURS),
    bays: businessFields.bays.default(1),
  })
  .refine((b) => b.sellsParts || b.providesServices, { message: 'Choose at least one activity', path: ['sellsParts'] });

/** Partial update: missing keys stay unchanged; "" clears description/district. */
export const businessUpdateSchema = z
  .object({ ...businessFields, description: clearableText(2000), district: clearableText(100) })
  .partial();

const offeringFields = {
  categorySlug: serviceCategorySchema,
  name: trimmed(2, 100),
  description: optionalText(500),
  priceFrom: money.nullish(),
  priceTo: money.nullish(),
  durationMin: z.number().int().min(10).max(600),
  isActive: z.boolean(),
};

const priceRangeOk = (o: { priceFrom?: number | null; priceTo?: number | null }) =>
  o.priceFrom == null || o.priceTo == null || o.priceTo >= o.priceFrom;

export const offeringSchema = z
  .object({
    ...offeringFields,
    durationMin: offeringFields.durationMin.default(60),
    isActive: offeringFields.isActive.default(true),
  })
  .refine(priceRangeOk, { message: 'priceTo must be >= priceFrom', path: ['priceTo'] });

/** Partial update; the price range is checked against the merged values by the API. */
export const offeringUpdateSchema = z.object({ ...offeringFields, description: clearableText(500) }).partial();

export const businessQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  kind: z.enum(['parts', 'services']).optional(),
  category: serviceCategorySchema.optional(),
  region: regionSchema.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  sort: z.enum(['rating', 'distance', 'new']).default('rating'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

/* -------------------------------- bookings -------------------------------- */

export const bookingCreateSchema = z.object({
  businessId: idSchema,
  offeringId: idSchema.nullish(),
  startsAt: z.iso.datetime({ offset: true }),
  vehicleLabel: optionalText(80),
  customerNote: optionalText(500),
});

export const bookingStatusSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'cancelled', 'no_show']),
  businessNote: optionalText(500),
});

export const slotsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  offeringId: idSchema.optional(),
});

/* -------------------------------- listings -------------------------------- */

export const compatSchema = z.object({
  makeSlug: makeSchema,
  modelSlug: z.string().trim().max(60).nullish(),
  yearFrom: yearSchema.nullish(),
  yearTo: yearSchema.nullish(),
});

const listingFields = {
  title: trimmed(3, 120),
  description: z.string().trim().max(3000).default(''),
  categorySlug: partCategorySchema,
  condition: conditionSchema,
  price: money,
  isNegotiable: z.boolean().default(false),
  brand: optionalText(60),
  oemNumber: optionalText(60),
  stock: z.number().int().min(0).max(10_000).default(1),
  isUniversal: z.boolean().default(false),
  compat: z.array(compatSchema).max(30).default([]),
  mediaIds: z.array(idSchema).max(10).default([]),
};

export const listingCreateSchema = z.object({
  businessId: idSchema,
  ...listingFields,
  status: z.enum(['draft', 'active']).default('active'),
});

export const listingUpdateSchema = z
  .object({
    title: listingFields.title,
    description: z.string().trim().max(3000),
    categorySlug: listingFields.categorySlug,
    condition: listingFields.condition,
    price: listingFields.price,
    isNegotiable: z.boolean(),
    brand: clearableText(60),
    oemNumber: clearableText(60),
    stock: z.number().int().min(0).max(10_000),
    isUniversal: z.boolean(),
    compat: z.array(compatSchema).max(30),
    mediaIds: z.array(idSchema).max(10),
    status: z.enum(['draft', 'active', 'sold', 'archived']),
  })
  .partial();

export const listingQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: partCategorySchema.optional(),
  make: makeSchema.optional(),
  model: z.string().max(60).optional(),
  year: z.coerce.number().int().min(CAR_YEAR_MIN).max(CAR_YEAR_MAX).optional(),
  condition: conditionSchema.optional(),
  region: regionSchema.optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  businessId: idSchema.optional(),
  sort: z.enum(['new', 'price_asc', 'price_desc']).default('new'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

/* --------------------------------- orders --------------------------------- */

export const orderCreateSchema = z
  .object({
    listingId: idSchema,
    quantity: z.number().int().min(1).max(100).default(1),
    delivery: z.enum(['pickup', 'delivery']).default('pickup'),
    address: optionalText(300),
    customerNote: optionalText(500),
  })
  .refine((o) => o.delivery === 'pickup' || !!o.address, { message: 'Address required', path: ['address'] });

export const orderStatusSchema = z.object({
  status: z.enum(['confirmed', 'ready', 'completed', 'cancelled']),
});

/* ------------------------------ part requests ----------------------------- */

export const partRequestCreateSchema = z.object({
  title: trimmed(3, 120),
  description: optionalText(1000),
  makeSlug: makeSchema.nullish(),
  modelSlug: z.string().trim().max(60).nullish(),
  year: yearSchema.nullish(),
  categorySlug: partCategorySchema.nullish(),
  regionSlug: regionSchema,
  mediaIds: z.array(idSchema).max(5).default([]),
});

export const offerCreateSchema = z.object({
  businessId: idSchema,
  price: money,
  condition: conditionSchema,
  note: optionalText(500),
  listingId: idSchema.nullish(),
});

export const offerStatusSchema = z.object({
  status: z.enum(['accepted', 'rejected', 'withdrawn']),
});

/* --------------------------------- reviews -------------------------------- */

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  text: optionalText(1000),
  bookingId: idSchema.nullish(),
  orderId: idSchema.nullish(),
});

export const reviewReplySchema = z.object({ reply: trimmed(1, 1000) });

/* ----------------------------------- AI ----------------------------------- */

export const aiListingDraftSchema = z.object({
  mediaIds: z.array(idSchema).min(1).max(4),
  hint: optionalText(300),
  businessId: idSchema.optional(),
  lang: langSchema.default('uz'),
});

export const aiIdentifySchema = z
  .object({
    mediaIds: z.array(idSchema).max(3).default([]),
    text: optionalText(1000),
    vehicleId: idSchema.optional(),
    vehicleLabel: optionalText(80),
    regionSlug: regionSchema.optional(),
    lang: langSchema.default('uz'),
  })
  .refine((v) => v.mediaIds.length > 0 || !!v.text, { message: 'Photo or text required', path: ['text'] });

export const aiChatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(30)
    .refine((m) => m[m.length - 1]?.role === 'user', { message: 'Last message must be from the user' }),
  mode: z.enum(['customer', 'seller', 'service']).default('customer'),
  businessId: idSchema.optional(),
  regionSlug: regionSchema.optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  lang: langSchema.default('uz'),
});

export const aiSearchSchema = z.object({
  q: trimmed(1, 300),
  lang: langSchema.default('uz'),
});

/* ---------------------------------- admin --------------------------------- */

export const adminBusinessPatchSchema = z.object({
  isVerified: z.boolean().optional(),
  status: z.enum(['active', 'hidden', 'blocked']).optional(),
});
export const adminListingPatchSchema = z.object({ status: z.enum(['active', 'blocked']) });
export const adminUserPatchSchema = z.object({ isBlocked: z.boolean() });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type OtpRequestInput = z.input<typeof otpRequestSchema>;
export type OtpVerifyInput = z.input<typeof otpVerifySchema>;
export type VehicleInput = z.input<typeof vehicleSchema>;
export type BusinessCreateInput = z.input<typeof businessCreateSchema>;
export type BusinessUpdateInput = z.input<typeof businessUpdateSchema>;
export type OfferingInput = z.input<typeof offeringSchema>;
export type OfferingUpdateInput = z.input<typeof offeringUpdateSchema>;
export type BusinessQuery = z.input<typeof businessQuerySchema>;
export type BookingCreateInput = z.input<typeof bookingCreateSchema>;
export type BookingStatusInput = z.input<typeof bookingStatusSchema>;
export type CompatInput = z.input<typeof compatSchema>;
export type ListingCreateInput = z.input<typeof listingCreateSchema>;
export type ListingUpdateInput = z.input<typeof listingUpdateSchema>;
export type ListingQuery = z.input<typeof listingQuerySchema>;
export type OrderCreateInput = z.input<typeof orderCreateSchema>;
export type PartRequestCreateInput = z.input<typeof partRequestCreateSchema>;
export type OfferCreateInput = z.input<typeof offerCreateSchema>;
export type ReviewCreateInput = z.input<typeof reviewCreateSchema>;
export type AiListingDraftInput = z.input<typeof aiListingDraftSchema>;
export type AiIdentifyInput = z.input<typeof aiIdentifySchema>;
export type AiChatInput = z.input<typeof aiChatSchema>;
export type AiSearchInput = z.input<typeof aiSearchSchema>;
