import {
  carLabel,
  isLang,
  type BookingDto,
  type BusinessDto,
  type BusinessSummaryDto,
  type CompatDto,
  type ListingDto,
  type MediaDto,
  type NotificationDto,
  type OfferDto,
  type OfferingDto,
  type OrderDto,
  type Paginated,
  type PartRequestDto,
  type ReviewDto,
  type UserDto,
  type VehicleDto,
} from '@garago/shared';
import type * as s from '../db/schema';
import type { MediaRef } from '../db/schema';

export type UserRow = typeof s.users.$inferSelect;
export type BusinessRow = typeof s.businesses.$inferSelect;
export type OfferingRow = typeof s.serviceOfferings.$inferSelect;
export type ListingRow = typeof s.listings.$inferSelect;
export type CompatRow = typeof s.listingCompat.$inferSelect;
export type BookingRow = typeof s.bookings.$inferSelect;
export type OrderRow = typeof s.orders.$inferSelect;
export type RequestRow = typeof s.partRequests.$inferSelect;
export type OfferRow = typeof s.offers.$inferSelect;
export type ReviewRow = typeof s.reviews.$inferSelect;
export type VehicleRow = typeof s.vehicles.$inferSelect;
export type NotificationRow = typeof s.notifications.$inferSelect;
export type MediaRow = typeof s.media.$inferSelect;

export type PersonRef = { id: string; name: string | null; phone: string | null };
export type BusinessContact = Pick<BusinessSummaryDto, 'id' | 'slug' | 'name' | 'phone' | 'address' | 'telegram'>;

const iso = (d: Date) => d.toISOString();
const round1 = (n: number) => Math.round(n * 10) / 10;

export interface BusinessExtras {
  serviceCategories?: string[];
  minPrice?: number | null;
  distanceKm?: number | null;
  includeOwner?: boolean;
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number): Paginated<T> {
  return { items, total, page, pageSize };
}

/** Row → DTO mappers. Media paths become URLs under the configured uploads base URL. */
export function createMappers(uploadsBaseUrl: string) {
  const url = (path: string) => `${uploadsBaseUrl}/${path}`;

  const media = (m: MediaRef): MediaDto => ({
    id: m.id,
    url: url(m.path),
    thumbUrl: url(m.thumbPath),
    width: m.width,
    height: m.height,
  });

  const mediaRef = (row: MediaRow): MediaRef => ({
    id: row.id,
    path: row.path,
    thumbPath: row.thumbPath,
    width: row.width,
    height: row.height,
  });

  const user = (row: UserRow): UserDto => ({
    id: row.id,
    phone: row.phone,
    name: row.name,
    lang: isLang(row.lang) ? row.lang : 'uz',
    isAdmin: row.isAdmin,
    telegramLinked: row.telegramId != null,
    createdAt: iso(row.createdAt),
  });

  const businessSummary = (row: BusinessRow): BusinessSummaryDto => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    regionSlug: row.regionSlug,
    address: row.address,
    phone: row.phone,
    telegram: row.telegram,
    ratingAvg: round1(row.ratingAvg),
    ratingCount: row.ratingCount,
    isVerified: row.isVerified,
    logoUrl: row.logo ? url(row.logo.thumbPath) : null,
  });

  const businessContact = (row: BusinessRow): BusinessContact => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    phone: row.phone,
    address: row.address,
    telegram: row.telegram,
  });

  const business = (row: BusinessRow, extras: BusinessExtras = {}): BusinessDto => ({
    ...businessSummary(row),
    description: row.description,
    sellsParts: row.sellsParts,
    providesServices: row.providesServices,
    district: row.district,
    lat: row.lat,
    lng: row.lng,
    workingHours: row.workingHours,
    bays: row.bays,
    coverUrl: row.photos[0] ? url(row.photos[0].path) : null,
    photos: row.photos.map(media),
    status: row.status,
    serviceCategories: extras.serviceCategories ?? [],
    minPrice: extras.minPrice ?? null,
    distanceKm: extras.distanceKm == null ? null : round1(extras.distanceKm),
    ...(extras.includeOwner ? { ownerId: row.ownerId } : {}),
    createdAt: iso(row.createdAt),
  });

  const offering = (row: OfferingRow): OfferingDto => ({
    id: row.id,
    businessId: row.businessId,
    categorySlug: row.categorySlug,
    name: row.name,
    description: row.description,
    priceFrom: row.priceFrom,
    priceTo: row.priceTo,
    durationMin: row.durationMin,
    isActive: row.isActive,
  });

  const review = (row: ReviewRow, authorName: string | null): ReviewDto => ({
    id: row.id,
    businessId: row.businessId,
    author: { name: authorName },
    rating: row.rating,
    text: row.text,
    reply: row.reply,
    createdAt: iso(row.createdAt),
  });

  const vehicle = (row: VehicleRow): VehicleDto => ({
    id: row.id,
    makeSlug: row.makeSlug,
    modelSlug: row.modelSlug,
    year: row.year,
    vin: row.vin,
    plate: row.plate,
    nickname: row.nickname,
    label: carLabel(row.makeSlug, row.modelSlug, row.year) || row.makeSlug,
  });

  const compat = (row: CompatRow): CompatDto => ({
    makeSlug: row.makeSlug,
    modelSlug: row.modelSlug,
    yearFrom: row.yearFrom,
    yearTo: row.yearTo,
  });

  const listing = (row: ListingRow, biz: BusinessRow, compatRows: CompatRow[]): ListingDto => ({
    id: row.id,
    businessId: row.businessId,
    business: businessSummary(biz),
    title: row.title,
    description: row.description,
    categorySlug: row.categorySlug,
    condition: row.condition,
    price: row.price,
    isNegotiable: row.isNegotiable,
    brand: row.brand,
    oemNumber: row.oemNumber,
    stock: row.stock,
    status: row.status,
    images: row.images.map(media),
    compat: compatRows.map(compat),
    isUniversal: row.isUniversal,
    views: row.views,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  });

  const booking = (row: BookingRow, biz: BusinessRow, customer: PersonRef, canReview: boolean): BookingDto => ({
    id: row.id,
    business: businessContact(biz),
    customer,
    offering:
      row.offeringName && row.offeringCategory
        ? { id: row.offeringId ?? '', name: row.offeringName, categorySlug: row.offeringCategory }
        : null,
    startsAt: iso(row.startsAt),
    endsAt: iso(row.endsAt),
    status: row.status,
    vehicleLabel: row.vehicleLabel,
    customerNote: row.customerNote,
    businessNote: row.businessNote,
    canReview,
    createdAt: iso(row.createdAt),
  });

  const order = (row: OrderRow, biz: BusinessRow, customer: PersonRef, canReview: boolean): OrderDto => ({
    id: row.id,
    listing: {
      id: row.listingId,
      title: row.listingTitle,
      imageUrl: row.listingImage ? url(row.listingImage.thumbPath) : null,
    },
    business: businessContact(biz),
    customer,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
    total: row.total,
    status: row.status,
    delivery: row.delivery,
    address: row.address,
    customerNote: row.customerNote,
    canReview,
    createdAt: iso(row.createdAt),
  });

  const offer = (row: OfferRow, biz: BusinessRow): OfferDto => ({
    id: row.id,
    requestId: row.requestId,
    business: businessSummary(biz),
    price: row.price,
    condition: row.condition,
    note: row.note,
    listingId: row.listingId,
    status: row.status,
    createdAt: iso(row.createdAt),
  });

  const partRequest = (
    row: RequestRow,
    customer: PersonRef | null,
    offersCount: number,
    myOffer?: OfferDto | null,
  ): PartRequestDto => ({
    id: row.id,
    customer,
    title: row.title,
    description: row.description,
    makeSlug: row.makeSlug,
    modelSlug: row.modelSlug,
    year: row.year,
    carLabel: carLabel(row.makeSlug, row.modelSlug, row.year),
    categorySlug: row.categorySlug,
    regionSlug: row.regionSlug,
    images: row.images.map(media),
    // An open request past its expiry date reads as closed everywhere.
    status: row.status === 'open' && row.expiresAt.getTime() < Date.now() ? 'closed' : row.status,
    offersCount,
    ...(myOffer !== undefined ? { myOffer } : {}),
    createdAt: iso(row.createdAt),
    expiresAt: iso(row.expiresAt),
  });

  const notification = (row: NotificationRow): NotificationDto => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data,
    readAt: row.readAt ? iso(row.readAt) : null,
    createdAt: iso(row.createdAt),
  });

  return {
    url,
    media,
    mediaRef,
    user,
    businessSummary,
    businessContact,
    business,
    offering,
    review,
    vehicle,
    compat,
    listing,
    booking,
    order,
    offer,
    partRequest,
    notification,
  };
}

export type Mappers = ReturnType<typeof createMappers>;
