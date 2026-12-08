'use client';

import { formatDateTime, formatPhone, type BookingDto, type BookingStatus } from '@avgo/shared';
import { CalendarX2, Car, Phone } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { BookingStatusBadge } from '@/components/status';
import { Button, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useNow, usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useUnread } from '@/lib/unread';

const TABS = ['pending', 'confirmed', 'completed', 'all'] as const;
type Tab = (typeof TABS)[number];

export default function BusinessBookingsPage() {
  return (
    <Suspense>
      <Bookings />
    </Suspense>
  );
}

function Bookings() {
  const { t } = useLang();
  const { business } = useBusiness();
  const router = useRouter();
  const params = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as Tab) : 'pending';
  const list = usePaged((page) => api.businesses.bookings(business.id, { status: tab === 'all' ? undefined : tab, page }), [business.id, tab]);

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {TABS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => router.replace(`/dashboard/${business.id}/bookings${s === 'pending' ? '' : `?status=${s}`}`)}
            className={cx('chip py-1.5', s === tab && 'chip-active')}
          >
            {s === 'all' ? t('common.all') : t(`booking.status.${s}`)}
          </button>
        ))}
      </div>
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ icon: <CalendarX2 className="size-6" />, title: t('common.empty') }}
      >
        {list.items.map((b) => (
          <BookingCard key={b.id} booking={b} onChange={(next) => (tab === 'all' || next.status === tab ? list.replace(next) : list.remove(next.id))} />
        ))}
      </PagedList>
    </div>
  );
}

function BookingCard({ booking, onChange }: { booking: BookingDto; onChange(b: BookingDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const { refresh } = useUnread();
  const [busy, setBusy] = useState<BookingStatus | null>(null);
  // Re-checked every half minute, so the buttons switch once the visit has started.
  const now = useNow();
  const started = new Date(booking.startsAt).getTime() <= now;
  const open = booking.status === 'pending' || booking.status === 'confirmed';

  async function setStatus(status: 'confirmed' | 'completed' | 'cancelled' | 'no_show') {
    if (status === 'cancelled' && !(await confirm({ title: t('booking.cancelConfirm'), danger: true, confirmText: t('action.cancel') }))) return;
    setBusy(status);
    try {
      onChange(await api.bookings.setStatus(booking.id, { status }));
      refresh();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">{formatDateTime(booking.startsAt, lang)}</p>
          <p className="text-sm text-slate-600">{booking.offering?.name ?? t('booking.anyService')}</p>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold">{booking.customer.name || t('common.customer')}</span>
        {booking.customer.phone && (
          <a href={`tel:${booking.customer.phone}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
            <Phone className="size-4" />
            {formatPhone(booking.customer.phone)}
          </a>
        )}
        {booking.vehicleLabel && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Car className="size-4" />
            {booking.vehicleLabel}
          </span>
        )}
      </div>
      {booking.customerNote && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{booking.customerNote}</p>}
      {open && (
        <div className="flex flex-wrap gap-2">
          {booking.status === 'pending' && (
            <Button size="sm" loading={busy === 'confirmed'} disabled={!!busy} onClick={() => void setStatus('confirmed')}>
              {t('action.confirm')}
            </Button>
          )}
          <Button size="sm" variant={booking.status === 'confirmed' ? 'primary' : 'secondary'} loading={busy === 'completed'} disabled={!!busy} onClick={() => void setStatus('completed')}>
            {t('action.complete')}
          </Button>
          {started && (
            <Button size="sm" variant="ghost" loading={busy === 'no_show'} disabled={!!busy} onClick={() => void setStatus('no_show')}>
              {t('booking.noShow')}
            </Button>
          )}
          <Button size="sm" variant="dangerGhost" loading={busy === 'cancelled'} disabled={!!busy} onClick={() => void setStatus('cancelled')}>
            {t('action.cancel')}
          </Button>
        </div>
      )}
    </div>
  );
}
