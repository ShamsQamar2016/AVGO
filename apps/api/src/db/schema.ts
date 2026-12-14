import type { WorkingHours } from '@avgo/shared';
import {
  bigint,
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** Snapshot of an uploaded image stored inside rows that show pictures. */
export interface MediaRef {
  id: string;
  path: string;
  thumbPath: string;
  width: number;
  height: number;
}

export const bookingStatusEnum = pgEnum('booking_status', ['pending', 'confirmed', 'completed', 'cancelled', 'no_show']);
export const orderStatusEnum = pgEnum('order_status', ['new', 'confirmed', 'ready', 'completed', 'cancelled']);
export const listingStatusEnum = pgEnum('listing_status', ['draft', 'active', 'sold', 'archived', 'blocked']);
export const businessStatusEnum = pgEnum('business_status', ['active', 'hidden', 'blocked']);
export const conditionEnum = pgEnum('part_condition', ['new', 'used', 'refurbished']);
export const requestStatusEnum = pgEnum('request_status', ['open', 'closed']);
export const offerStatusEnum = pgEnum('offer_status', ['active', 'accepted', 'rejected', 'withdrawn']);
export const deliveryEnum = pgEnum('delivery_method', ['pickup', 'delivery']);
export const loginTokenStatusEnum = pgEnum('login_token_status', ['pending', 'confirmed', 'used']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const money = (name: string) => bigint(name, { mode: 'number' });

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  phone: text('phone').unique(),
  name: text('name'),
  lang: text('lang').notNull().default('uz'),
  isAdmin: boolean('is_admin').notNull().default(false),
  isBlocked: boolean('is_blocked').notNull().default(false),
  telegramId: bigint('telegram_id', { mode: 'number' }).unique(),
  telegramUsername: text('telegram_username'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    phone: text('phone').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('otp_codes_phone_idx').on(t.phone, t.createdAt)],
);

export const loginTokens = pgTable('login_tokens', {
  token: text('token').primaryKey(),
  status: loginTokenStatusEnum('status').notNull().default('pending'),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const media = pgTable(
  'media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    thumbPath: text('thumb_path').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    mime: text('mime').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('media_owner_idx').on(t.ownerId)],
);

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

/**
 * The image files themselves when UPLOAD_STORAGE=db: for hosts without a lasting disk (Render). The path is
 * the same one the disk storage would use, so a move between the two is a plain copy.
 */
export const mediaFiles = pgTable('media_files', {
  path: text('path').primaryKey(),
  data: bytea('data').notNull(),
  createdAt: createdAt(),
});

export const vehicles = pgTable(
  'vehicles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    makeSlug: text('make_slug').notNull(),
    modelSlug: text('model_slug'),
    year: integer('year'),
    vin: text('vin'),
    plate: text('plate'),
    nickname: text('nickname'),
    createdAt: createdAt(),
  },
  (t) => [index('vehicles_user_idx').on(t.userId)],
);

export const businesses = pgTable(
  'businesses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    sellsParts: boolean('sells_parts').notNull().default(false),
    providesServices: boolean('provides_services').notNull().default(false),
    phone: text('phone').notNull(),
    telegram: text('telegram'),
    address: text('address').notNull(),
    regionSlug: text('region_slug').notNull(),
    district: text('district'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    workingHours: jsonb('working_hours').$type<WorkingHours>().notNull(),
    bays: integer('bays').notNull().default(1),
    logo: jsonb('logo').$type<MediaRef | null>(),
    photos: jsonb('photos').$type<MediaRef[]>().notNull().default([]),
    ratingAvg: real('rating_avg').notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),
    isVerified: boolean('is_verified').notNull().default(false),
    status: businessStatusEnum('status').notNull().default('active'),
    searchText: text('search_text').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('businesses_region_idx').on(t.regionSlug, t.status), index('businesses_owner_idx').on(t.ownerId)],
);

export const serviceOfferings = pgTable(
  'service_offerings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    categorySlug: text('category_slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    priceFrom: money('price_from'),
    priceTo: money('price_to'),
    durationMin: integer('duration_min').notNull().default(60),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('offerings_business_idx').on(t.businessId), index('offerings_category_idx').on(t.categorySlug)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    offeringId: uuid('offering_id').references(() => serviceOfferings.id, { onDelete: 'set null' }),
    offeringName: text('offering_name'),
    offeringCategory: text('offering_category'),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: bookingStatusEnum('status').notNull().default('pending'),
    vehicleLabel: text('vehicle_label'),
    customerNote: text('customer_note'),
    businessNote: text('business_note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('bookings_business_idx').on(t.businessId, t.startsAt), index('bookings_customer_idx').on(t.customerId)],
);

export const listings = pgTable(
  'listings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    categorySlug: text('category_slug').notNull(),
    condition: conditionEnum('condition').notNull(),
    price: money('price').notNull(),
    isNegotiable: boolean('is_negotiable').notNull().default(false),
    brand: text('brand'),
    oemNumber: text('oem_number'),
    stock: integer('stock').notNull().default(1),
    status: listingStatusEnum('status').notNull().default('active'),
    images: jsonb('images').$type<MediaRef[]>().notNull().default([]),
    isUniversal: boolean('is_universal').notNull().default(false),
    views: integer('views').notNull().default(0),
    searchText: text('search_text').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('listings_status_category_idx').on(t.status, t.categorySlug),
    index('listings_business_idx').on(t.businessId),
    index('listings_created_idx').on(t.createdAt),
  ],
);

export const listingCompat = pgTable(
  'listing_compat',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    makeSlug: text('make_slug').notNull(),
    modelSlug: text('model_slug'),
    yearFrom: integer('year_from'),
    yearTo: integer('year_to'),
  },
  (t) => [index('compat_make_model_idx').on(t.makeSlug, t.modelSlug), index('compat_listing_idx').on(t.listingId)],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
    listingTitle: text('listing_title').notNull(),
    listingImage: jsonb('listing_image').$type<MediaRef | null>(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    unitPrice: money('unit_price').notNull(),
    total: money('total').notNull(),
    status: orderStatusEnum('status').notNull().default('new'),
    delivery: deliveryEnum('delivery').notNull().default('pickup'),
    address: text('address'),
    customerNote: text('customer_note'),
    /** True once stock was taken for this order (confirmed); used to give it back on cancel. */
    stockReserved: boolean('stock_reserved').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('orders_business_idx').on(t.businessId, t.createdAt), index('orders_customer_idx').on(t.customerId)],
);

export const partRequests = pgTable(
  'part_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    makeSlug: text('make_slug'),
    modelSlug: text('model_slug'),
    year: integer('year'),
    categorySlug: text('category_slug'),
    regionSlug: text('region_slug').notNull(),
    images: jsonb('images').$type<MediaRef[]>().notNull().default([]),
    status: requestStatusEnum('status').notNull().default('open'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('requests_region_idx').on(t.regionSlug, t.status, t.createdAt),
    index('requests_customer_idx').on(t.customerId),
  ],
);

export const offers = pgTable(
  'offers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id')
      .notNull()
      .references(() => partRequests.id, { onDelete: 'cascade' }),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    price: money('price').notNull(),
    condition: conditionEnum('condition').notNull(),
    note: text('note'),
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'set null' }),
    status: offerStatusEnum('status').notNull().default('active'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('offers_request_business_uq').on(t.requestId, t.businessId)],
);

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    rating: integer('rating').notNull(),
    text: text('text'),
    reply: text('reply'),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('reviews_business_idx').on(t.businessId, t.createdAt),
    uniqueIndex('reviews_booking_uq').on(t.bookingId),
    uniqueIndex('reviews_order_uq').on(t.orderId),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt)],
);

export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    feature: text('feature').notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    cacheReadTokens: integer('cache_read_tokens').notNull().default(0),
    cacheWriteTokens: integer('cache_write_tokens').notNull().default(0),
    ok: boolean('ok').notNull(),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('ai_usage_user_idx').on(t.userId, t.createdAt), index('ai_usage_created_idx').on(t.createdAt)],
);
