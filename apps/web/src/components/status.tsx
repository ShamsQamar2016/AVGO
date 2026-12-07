'use client';

import type { BookingStatus, ListingStatus, OfferStatus, OrderStatus, RequestStatus } from '@garago/shared';
import { useT } from '@/lib/i18n';
import { Badge } from './ui';

type Tone = 'gray' | 'green' | 'blue' | 'yellow' | 'red' | 'orange';

const BOOKING: Record<BookingStatus, Tone> = { pending: 'yellow', confirmed: 'blue', completed: 'green', cancelled: 'gray', no_show: 'red' };
const ORDER: Record<OrderStatus, Tone> = { new: 'yellow', confirmed: 'blue', ready: 'orange', completed: 'green', cancelled: 'gray' };
const LISTING: Record<ListingStatus, Tone> = { draft: 'gray', active: 'green', sold: 'blue', archived: 'gray', blocked: 'red' };
const OFFER: Record<OfferStatus, Tone> = { active: 'blue', accepted: 'green', rejected: 'gray', withdrawn: 'gray' };
const REQUEST: Record<RequestStatus, Tone> = { open: 'green', closed: 'gray' };

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const t = useT();
  return <Badge tone={BOOKING[status]}>{t(`booking.status.${status}`)}</Badge>;
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  return <Badge tone={ORDER[status]}>{t(`order.status.${status}`)}</Badge>;
}

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  const t = useT();
  return <Badge tone={LISTING[status]}>{t(`biz.listingStatus.${status}`)}</Badge>;
}

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  const t = useT();
  return <Badge tone={OFFER[status]}>{t(`offer.status.${status}`)}</Badge>;
}

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useT();
  return <Badge tone={REQUEST[status]}>{t(`requests.status.${status}`)}</Badge>;
}
