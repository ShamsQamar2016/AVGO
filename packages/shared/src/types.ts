import type { Lang } from './constants/localized';
import type { WorkingHours } from './utils/time';

/** Response shapes of the AVGO API (dates are ISO strings). */

export type Condition = 'new' | 'used' | 'refurbished';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type OrderStatus = 'new' | 'confirmed' | 'ready' | 'completed' | 'cancelled';
export type ListingStatus = 'draft' | 'active' | 'sold' | 'archived' | 'blocked';
export type BusinessStatus = 'active' | 'hidden' | 'blocked';
export type RequestStatus = 'open' | 'closed';
export type OfferStatus = 'active' | 'accepted' | 'rejected' | 'withdrawn';
export type AiMode = 'customer' | 'seller' | 'service';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UserDto {
  id: string;
  phone: string | null;
  name: string | null;
  lang: Lang;
  isAdmin: boolean;
  telegramLinked: boolean;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface MediaDto {
  id: string;
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
}

export interface VehicleDto {
  id: string;
  makeSlug: string;
  modelSlug: string | null;
  year: number | null;
  vin: string | null;
  plate: string | null;
  nickname: string | null;
  label: string;
}

export interface BusinessSummaryDto {
  id: string;
  slug: string;
  name: string;
  regionSlug: string;
  address: string;
  phone: string;
  telegram: string | null;
  ratingAvg: number;
  ratingCount: number;
  isVerified: boolean;
  logoUrl: string | null;
}

export interface BusinessDto extends BusinessSummaryDto {
  description: string | null;
  sellsParts: boolean;
  providesServices: boolean;
  district: string | null;
  lat: number;
  lng: number;
  workingHours: WorkingHours;
  bays: number;
  coverUrl: string | null;
  photos: MediaDto[];
  status: BusinessStatus;
  serviceCategories: string[];
  minPrice: number | null;
  distanceKm: number | null;
  ownerId?: string;
  createdAt: string;
}

export interface OfferingDto {
  id: string;
  businessId: string;
  categorySlug: string;
  name: string;
  description: string | null;
  priceFrom: number | null;
  priceTo: number | null;
  durationMin: number;
  isActive: boolean;
}

export interface BusinessDetailDto extends BusinessDto {
  offerings: OfferingDto[];
  reviews: ReviewDto[];
  listingsCount: number;
}

export interface SlotDto {
  time: string;
  startsAt: string;
  available: boolean;
}

export interface BookingDto {
  id: string;
  business: Pick<BusinessSummaryDto, 'id' | 'slug' | 'name' | 'phone' | 'address' | 'telegram'>;
  customer: { id: string; name: string | null; phone: string | null };
  offering: { id: string; name: string; categorySlug: string } | null;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  vehicleLabel: string | null;
  customerNote: string | null;
  businessNote: string | null;
  canReview: boolean;
  createdAt: string;
}

export interface CompatDto {
  makeSlug: string;
  modelSlug: string | null;
  yearFrom: number | null;
  yearTo: number | null;
}

export interface ListingDto {
  id: string;
  businessId: string;
  business: BusinessSummaryDto;
  title: string;
  description: string;
  categorySlug: string;
  condition: Condition;
  price: number;
  isNegotiable: boolean;
  brand: string | null;
  oemNumber: string | null;
  stock: number;
  status: ListingStatus;
  images: MediaDto[];
  compat: CompatDto[];
  isUniversal: boolean;
  views: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDto {
  id: string;
  /** id is null when the listing was deleted after the order. */
  listing: { id: string | null; title: string; imageUrl: string | null };
  business: Pick<BusinessSummaryDto, 'id' | 'slug' | 'name' | 'phone' | 'address' | 'telegram'>;
  customer: { id: string; name: string | null; phone: string | null };
  quantity: number;
  unitPrice: number;
  total: number;
  status: OrderStatus;
  delivery: 'pickup' | 'delivery';
  address: string | null;
  customerNote: string | null;
  canReview: boolean;
  createdAt: string;
}

export interface PartRequestDto {
  id: string;
  customer: { id: string; name: string | null; phone: string | null } | null;
  title: string;
  description: string | null;
  makeSlug: string | null;
  modelSlug: string | null;
  year: number | null;
  carLabel: string;
  categorySlug: string | null;
  regionSlug: string;
  images: MediaDto[];
  status: RequestStatus;
  offersCount: number;
  myOffer?: OfferDto | null;
  createdAt: string;
  expiresAt: string;
}

export interface OfferDto {
  id: string;
  requestId: string;
  business: BusinessSummaryDto;
  price: number;
  condition: Condition;
  note: string | null;
  listingId: string | null;
  status: OfferStatus;
  createdAt: string;
}

export interface PartRequestDetailDto extends PartRequestDto {
  offers: OfferDto[];
}

export interface ReviewDto {
  id: string;
  businessId: string;
  author: { name: string | null };
  rating: number;
  text: string | null;
  reply: string | null;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface BusinessStatsDto {
  activeListings: number;
  listingViews: number;
  pendingBookings: number;
  todayBookings: number;
  newOrders: number;
  openRequestsInRegion: number;
  ratingAvg: number;
  ratingCount: number;
}

export interface AdminStatsDto {
  users: number;
  businesses: number;
  pendingVerification: number;
  activeListings: number;
  bookings: number;
  orders: number;
  openRequests: number;
  aiCallsToday: number;
}

export interface PriceStatsDto {
  count: number;
  min: number | null;
  median: number | null;
  max: number | null;
}

/* ----------------------------------- AI ----------------------------------- */

export interface ListingDraftDto {
  title: string;
  description: string;
  categorySlug: string;
  condition: Condition;
  brand: string | null;
  oemNumber: string | null;
  isUniversal: boolean;
  compat: CompatDto[];
  confidence: 'high' | 'medium' | 'low';
  notes: string | null;
  priceStats: PriceStatsDto | null;
}

export interface IdentifyResultDto {
  kind: 'part' | 'problem' | 'warning_light' | 'other';
  summary: string;
  partName: string | null;
  partCategory: string | null;
  serviceCategory: string | null;
  urgency: 'low' | 'medium' | 'high';
  advice: string[];
  searchQuery: string | null;
  parts: ListingDto[];
  services: BusinessDto[];
}

export type AiCard =
  | { type: 'listing'; listing: ListingDto }
  | { type: 'business'; business: BusinessDto }
  | { type: 'request'; request: PartRequestDto };

export interface AiChatResponse {
  reply: string;
  cards: AiCard[];
}

export interface AiSearchResponse {
  kind: 'parts' | 'services';
  q: string | null;
  partCategory: string | null;
  serviceCategory: string | null;
  makeSlug: string | null;
  modelSlug: string | null;
  year: number | null;
  regionSlug: string | null;
  condition: Condition | null;
  maxPrice: number | null;
  source: 'ai' | 'rules';
}

export interface AiStatusDto {
  enabled: boolean;
  model: string | null;
}

/** Where Android users get the mobile app: its Google Play page, or the APK file before it is on Google Play. */
export interface AndroidAppDto {
  url: string;
  store: 'play' | 'apk';
}

export interface MetaDto {
  version: string;
  ai: AiStatusDto;
  telegramBot: string | null;
  smsDevMode: boolean;
  /** How to reach the team (privacy policy, account deletion help). */
  support: { email: string | null; phone: string | null };
  /** Null until the app can be downloaded: then the website offers it to Android visitors. */
  androidApp: AndroidAppDto | null;
}
