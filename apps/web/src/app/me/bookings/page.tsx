'use client';

import { formatDateTime, type BookingDto } from '@avgo/shared';
import { CalendarX2, Car, Phone } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { ReviewButton } from '@/components/review-button';
import { BookingStatusBadge } from '@/components/status';
import { Button, LinkButton, PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useNow, usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function MyBookingsPage() {
  return (
    <RequireAuth>
      <MyBookings />
    </RequireAuth>
  );
}

function MyBookings() {
  const { t } = useLang();
  const list = usePaged((page) => api.me.bookings({ page }), []);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('me.bookings')} />
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{
          icon: <CalendarX2 className="size-6" />,
          title: t('common.empty'),
          action: <LinkButton href="/services">{t('nav.services')}</LinkButton>,
        }}
      >
        {list.items.map((b) => (
          <BookingRow key={b.id} booking={b} onChange={list.replace} />
        ))}
      </PagedList>
    </div>
  );
}

function BookingRow({ booking, onChange }: { booking: BookingDto; onChange(b: BookingDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  // Re-checked every half minute, so the cancel button goes away once the visit has started.
  const now = useNow();
  const cancellable = (booking.status === 'pending' || booking.status === 'confirmed') && new Date(booking.startsAt).getTime() > now;

  async function cancel() {
    if (!(await confirm({ title: t('booking.cancelConfirm'), danger: true, confirmText: t('action.cancel') }))) return;
    setBusy(true);
    try {
      onChange(await api.bookings.setStatus(booking.id, { status: 'cancelled' }));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/b/${booking.business.slug}`} className="font-bold hover:text-brand-700">
            {booking.business.name}
          </Link>
          <p className="text-sm text-slate-600">{booking.offering?.name ?? t('booking.anyService')}</p>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold text-slate-900">{formatDateTime(booking.startsAt, lang)}</span>
        {booking.vehicleLabel && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Car className="size-4" />
            {booking.vehicleLabel}
          </span>
        )}
      </div>
      <p className="text-sm text-slate-500">{booking.business.address}</p>
      {booking.businessNote && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{booking.businessNote}</p>}
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${booking.business.phone}`} className="chip py-1.5">
          <Phone className="size-4" />
          {t('action.call')}
        </a>
        {booking.canReview && <ReviewButton businessId={booking.business.id} bookingId={booking.id} size="sm" variant="soft" onDone={() => onChange({ ...booking, canReview: false })} />}
        {cancellable && (
          <Button size="sm" variant="dangerGhost" loading={busy} onClick={() => void cancel()}>
            {t('action.cancel')}
          </Button>
        )}
      </div>
    </div>
  );
}
