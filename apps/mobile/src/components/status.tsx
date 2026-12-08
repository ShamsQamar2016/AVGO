import type { BookingStatus, Condition, ListingStatus, OfferStatus, OrderStatus, RequestStatus } from '@garago/shared';
import { useT } from '@/lib/i18n';
import { Badge, type Tone } from './ui';

// The same colours as the website, so a status reads the same everywhere.
const BOOKING: Record<BookingStatus, Tone> = { pending: 'yellow', confirmed: 'blue', completed: 'green', cancelled: 'gray', no_show: 'red' };
const ORDER: Record<OrderStatus, Tone> = { new: 'yellow', confirmed: 'blue', ready: 'orange', completed: 'green', cancelled: 'gray' };
const LISTING: Record<ListingStatus, Tone> = { draft: 'gray', active: 'green', sold: 'blue', archived: 'gray', blocked: 'red' };
const OFFER: Record<OfferStatus, Tone> = { active: 'blue', accepted: 'green', rejected: 'gray', withdrawn: 'gray' };
const REQUEST: Record<RequestStatus, Tone> = { open: 'green', closed: 'gray' };
const CONDITION: Record<Condition, Tone> = { new: 'green', used: 'gray', refurbished: 'yellow' };

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const t = useT();
  return <Badge tone={BOOKING[status]} label={t(`booking.status.${status}`)} />;
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  return <Badge tone={ORDER[status]} label={t(`order.status.${status}`)} />;
}

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  const t = useT();
  return <Badge tone={LISTING[status]} label={t(`biz.listingStatus.${status}`)} />;
}

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  const t = useT();
  return <Badge tone={OFFER[status]} label={t(`offer.status.${status}`)} />;
}

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const t = useT();
  return <Badge tone={REQUEST[status]} label={t(`requests.status.${status}`)} />;
}

export function ConditionBadge({ condition }: { condition: Condition }) {
  const t = useT();
  return <Badge tone={CONDITION[condition]} label={t(`condition.${condition}`)} />;
}
