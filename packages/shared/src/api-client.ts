import type { Lang } from './constants/localized';
import type {
  AiChatInput,
  AiIdentifyInput,
  AiListingDraftInput,
  AiSearchInput,
  BookingCreateInput,
  BookingStatusInput,
  BusinessCreateInput,
  BusinessQuery,
  BusinessUpdateInput,
  ListingCreateInput,
  ListingQuery,
  ListingUpdateInput,
  OfferCreateInput,
  OfferingInput,
  OfferingUpdateInput,
  OrderCreateInput,
  PartRequestCreateInput,
  ReviewCreateInput,
  VehicleInput,
} from './schemas';
import type {
  AdminStatsDto,
  AiChatResponse,
  AiSearchResponse,
  AiStatusDto,
  AuthResponse,
  BookingDto,
  BusinessDetailDto,
  BusinessDto,
  BusinessStatsDto,
  IdentifyResultDto,
  ListingDraftDto,
  ListingDto,
  MediaDto,
  MetaDto,
  NotificationDto,
  OfferDto,
  OfferingDto,
  OrderDto,
  Paginated,
  PartRequestDetailDto,
  PartRequestDto,
  PriceStatsDto,
  ReviewDto,
  SlotDto,
  UserDto,
  VehicleDto,
} from './types';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly params?: Record<string, string | number>;

  constructor(status: number, code: string, message: string, details?: unknown, params?: Record<string, string | number>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.params = params;
  }
}

export interface ApiClientOptions {
  /** Base URL including the version prefix, e.g. "https://avgo.uz/api/v1" or "/api/v1". */
  baseUrl: string;
  getToken?: () => string | null | undefined | Promise<string | null | undefined>;
  getLang?: () => Lang;
  onUnauthorized?: () => void;
  fetch?: typeof fetch;
}

type QueryValue = string | number | boolean | null | undefined;
type Query = Record<string, QueryValue>;

export function toQueryString(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query as Query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  return params.toString();
}

interface RequestInit2 {
  body?: unknown;
  query?: object;
  signal?: AbortSignal;
}

export function createApiClient(options: ApiClientOptions) {
  const doFetch = options.fetch ?? ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init));
  const base = options.baseUrl.replace(/\/$/, '');

  async function request<T>(method: string, path: string, init: RequestInit2 = {}): Promise<T> {
    let url = base + path;
    if (init.query) {
      const qs = toQueryString(init.query);
      if (qs) url += `?${qs}`;
    }
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = await options.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    const lang = options.getLang?.();
    if (lang) headers['Accept-Language'] = lang;

    let body: BodyInit | undefined;
    if (typeof FormData !== 'undefined' && init.body instanceof FormData) {
      body = init.body;
    } else if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.body);
    }

    let res: Response;
    try {
      res = await doFetch(url, { method, headers, body, signal: init.signal });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') throw err;
      throw new ApiError(0, 'NETWORK', 'Network error');
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const error = (data as { error?: { code?: string; message?: string; details?: unknown; params?: Record<string, string | number> } } | null)?.error;
      const code =
        error?.code ?? (res.status === 401 ? 'UNAUTHORIZED' : res.status === 404 ? 'NOT_FOUND' : res.status === 429 ? 'RATE_LIMITED' : 'INTERNAL');
      if (res.status === 401) options.onUnauthorized?.();
      throw new ApiError(res.status, code, error?.message ?? res.statusText, error?.details, error?.params);
    }
    return data as T;
  }

  const get = <T>(path: string, query?: object, signal?: AbortSignal) => request<T>('GET', path, { query, signal });
  const post = <T>(path: string, body?: unknown) => request<T>('POST', path, { body: body ?? {} });
  const patch = <T>(path: string, body: unknown) => request<T>('PATCH', path, { body });
  const del = <T>(path: string) => request<T>('DELETE', path);

  return {
    request,
    meta: () => get<MetaDto>('/meta'),

    auth: {
      requestOtp: (phone: string) => post<{ ok: true; devCode?: string; retryAfterSec: number }>('/auth/otp/request', { phone }),
      verifyOtp: (phone: string, code: string, name?: string) => post<AuthResponse>('/auth/otp/verify', { phone, code, name }),
      telegramWebApp: (initData: string) => post<AuthResponse>('/auth/telegram/webapp', { initData }),
      telegramLinkStart: () => post<{ token: string; url: string; expiresAt: string }>('/auth/telegram/link'),
      telegramLinkPoll: (token: string) =>
        get<{ status: 'pending' | 'confirmed' | 'expired'; auth?: AuthResponse }>(`/auth/telegram/link/${encodeURIComponent(token)}`),
    },

    me: {
      get: () => get<UserDto>('/me'),
      update: (input: { name?: string; lang?: Lang }) => patch<UserDto>('/me', input),
      /** Deletes the account and all its data for good. */
      delete: () => del<void>('/me'),
      vehicles: () => get<VehicleDto[]>('/me/vehicles'),
      addVehicle: (input: VehicleInput) => post<VehicleDto>('/me/vehicles', input),
      updateVehicle: (id: string, input: Partial<VehicleInput>) => patch<VehicleDto>(`/me/vehicles/${id}`, input),
      deleteVehicle: (id: string) => del<void>(`/me/vehicles/${id}`),
      bookings: (query?: { page?: number }) => get<Paginated<BookingDto>>('/me/bookings', query),
      orders: (query?: { page?: number }) => get<Paginated<OrderDto>>('/me/orders', query),
      requests: (query?: { page?: number }) => get<Paginated<PartRequestDto>>('/me/requests', query),
      businesses: () => get<BusinessDto[]>('/me/businesses'),
      notifications: (query?: { page?: number }) => get<Paginated<NotificationDto> & { unread: number }>('/me/notifications', query),
      markNotificationsRead: (ids?: string[]) => post<{ ok: true }>('/me/notifications/read', { ids }),
    },

    businesses: {
      list: (query: BusinessQuery = {}, signal?: AbortSignal) => get<Paginated<BusinessDto>>('/businesses', query, signal),
      get: (idOrSlug: string) => get<BusinessDetailDto>(`/businesses/${encodeURIComponent(idOrSlug)}`),
      create: (input: BusinessCreateInput) => post<BusinessDto>('/businesses', input),
      update: (id: string, input: BusinessUpdateInput) => patch<BusinessDto>(`/businesses/${id}`, input),
      stats: (id: string) => get<BusinessStatsDto>(`/businesses/${id}/stats`),
      slots: (id: string, date: string, offeringId?: string) => get<SlotDto[]>(`/businesses/${id}/slots`, { date, offeringId }),
      addOffering: (id: string, input: OfferingInput) => post<OfferingDto>(`/businesses/${id}/offerings`, input),
      updateOffering: (id: string, offeringId: string, input: OfferingUpdateInput) =>
        patch<OfferingDto>(`/businesses/${id}/offerings/${offeringId}`, input),
      deleteOffering: (id: string, offeringId: string) => del<void>(`/businesses/${id}/offerings/${offeringId}`),
      listings: (id: string, query?: { status?: string; page?: number }) => get<Paginated<ListingDto>>(`/businesses/${id}/listings`, query),
      bookings: (id: string, query?: { status?: string; from?: string; to?: string; page?: number }) =>
        get<Paginated<BookingDto>>(`/businesses/${id}/bookings`, query),
      orders: (id: string, query?: { status?: string; page?: number }) => get<Paginated<OrderDto>>(`/businesses/${id}/orders`, query),
      requestFeed: (id: string, query?: { page?: number }) => get<Paginated<PartRequestDto>>(`/businesses/${id}/request-feed`, query),
      reviews: (id: string, query?: { page?: number }) => get<Paginated<ReviewDto>>(`/businesses/${id}/reviews`, query),
      addReview: (id: string, input: ReviewCreateInput) => post<ReviewDto>(`/businesses/${id}/reviews`, input),
    },

    reviews: {
      reply: (reviewId: string, reply: string) => post<ReviewDto>(`/reviews/${reviewId}/reply`, { reply }),
    },

    listings: {
      search: (query: ListingQuery = {}, signal?: AbortSignal) => get<Paginated<ListingDto>>('/listings', query, signal),
      get: (id: string) => get<ListingDto & { similar: ListingDto[] }>(`/listings/${id}`),
      create: (input: ListingCreateInput) => post<ListingDto>('/listings', input),
      update: (id: string, input: ListingUpdateInput) => patch<ListingDto>(`/listings/${id}`, input),
      remove: (id: string) => del<void>(`/listings/${id}`),
      priceStats: (query: { category?: string; make?: string; model?: string; q?: string }) => get<PriceStatsDto>('/listings/price-stats', query),
    },

    bookings: {
      create: (input: BookingCreateInput) => post<BookingDto>('/bookings', input),
      setStatus: (id: string, input: BookingStatusInput) => patch<BookingDto>(`/bookings/${id}/status`, input),
    },

    orders: {
      create: (input: OrderCreateInput) => post<OrderDto>('/orders', input),
      setStatus: (id: string, status: 'confirmed' | 'ready' | 'completed' | 'cancelled') => patch<OrderDto>(`/orders/${id}/status`, { status }),
    },

    requests: {
      create: (input: PartRequestCreateInput) => post<PartRequestDto>('/requests', input),
      get: (id: string) => get<PartRequestDetailDto>(`/requests/${id}`),
      close: (id: string) => post<PartRequestDto>(`/requests/${id}/close`),
      offer: (id: string, input: OfferCreateInput) => post<OfferDto>(`/requests/${id}/offers`, input),
      setOfferStatus: (offerId: string, status: 'accepted' | 'rejected' | 'withdrawn') => patch<OfferDto>(`/offers/${offerId}`, { status }),
    },

    uploads: {
      /** `form` must contain one or more `file` fields. */
      images: (form: FormData) => request<MediaDto[]>('POST', '/uploads', { body: form }),
    },

    ai: {
      status: () => get<AiStatusDto>('/ai/status'),
      listingDraft: (input: AiListingDraftInput) => post<ListingDraftDto>('/ai/listing-draft', input),
      identify: (input: AiIdentifyInput) => post<IdentifyResultDto>('/ai/identify', input),
      chat: (input: AiChatInput) => post<AiChatResponse>('/ai/chat', input),
      search: (input: AiSearchInput) => post<AiSearchResponse>('/ai/search', input),
    },

    admin: {
      stats: () => get<AdminStatsDto>('/admin/stats'),
      businesses: (query?: { status?: string; verified?: boolean; page?: number }) => get<Paginated<BusinessDto>>('/admin/businesses', query),
      updateBusiness: (id: string, input: { isVerified?: boolean; status?: 'active' | 'hidden' | 'blocked' }) =>
        patch<BusinessDto>(`/admin/businesses/${id}`, input),
      setListingStatus: (id: string, status: 'active' | 'blocked') => patch<ListingDto>(`/admin/listings/${id}`, { status }),
      users: (query?: { q?: string; page?: number }) => get<Paginated<UserDto & { isBlocked: boolean }>>('/admin/users', query),
      setUserBlocked: (id: string, isBlocked: boolean) => patch<UserDto>(`/admin/users/${id}`, { isBlocked }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
