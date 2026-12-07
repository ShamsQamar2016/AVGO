'use client';

import { formatDateTime, formatPhone, formatPrice, type OrderDto, type OrderStatus } from '@garago/shared';
import { MapPin, Package, PackageX, Phone } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { OrderStatusBadge } from '@/components/status';
import { Button, Thumb, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useUnread } from '@/lib/unread';

const TABS = ['new', 'confirmed', 'ready', 'completed', 'all'] as const;
type Tab = (typeof TABS)[number];

export default function BusinessOrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}

function Orders() {
  const { t } = useLang();
  const { business } = useBusiness();
  const router = useRouter();
  const params = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get('status') ?? '') ? (params.get('status') as Tab) : 'new';
  const list = usePaged((page) => api.businesses.orders(business.id, { status: tab === 'all' ? undefined : tab, page }), [business.id, tab]);

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {TABS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => router.replace(`/dashboard/${business.id}/orders${s === 'new' ? '' : `?status=${s}`}`)}
            className={cx('chip py-1.5', s === tab && 'chip-active')}
          >
            {s === 'all' ? t('common.all') : t(`order.status.${s}`)}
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
        empty={{ icon: <PackageX className="size-6" />, title: t('common.empty') }}
      >
        {list.items.map((o) => (
          <OrderCard key={o.id} order={o} onChange={(next) => (tab === 'all' || next.status === tab ? list.replace(next) : list.remove(next.id))} />
        ))}
      </PagedList>
    </div>
  );
}

const NEXT: Partial<Record<OrderStatus, 'confirmed' | 'ready' | 'completed'>> = { new: 'confirmed', confirmed: 'ready', ready: 'completed' };

function OrderCard({ order, onChange }: { order: OrderDto; onChange(o: OrderDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const { refresh } = useUnread();
  const [busy, setBusy] = useState<string | null>(null);
  const next = NEXT[order.status];

  async function setStatus(status: 'confirmed' | 'ready' | 'completed' | 'cancelled') {
    if (status === 'cancelled' && !(await confirm({ title: `${t('action.cancel')}?`, danger: true, confirmText: t('action.cancel') }))) return;
    setBusy(status);
    try {
      onChange(await api.orders.setStatus(order.id, status));
      refresh();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  const nextLabel = next === 'confirmed' ? t('action.confirm') : next === 'ready' ? t('action.markReady') : t('action.complete');

  return (
    <div className="card space-y-3 p-4">
      <div className="flex gap-3">
        <Thumb src={order.listing.imageUrl} alt="" className="size-16 shrink-0 rounded-xl" icon={<Package className="size-6" />} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {order.listing.id ? (
              <Link href={`/p/${order.listing.id}`} className="font-semibold hover:text-brand-700">
                {order.listing.title}
              </Link>
            ) : (
              <span className="font-semibold">{order.listing.title}</span>
            )}
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-sm">
            <span className="font-bold">{formatPrice(order.total, lang)}</span>
            <span className="text-slate-500">
              {' '}
              · {order.quantity} × {formatPrice(order.unitPrice, lang)}
            </span>
          </p>
          <p className="text-xs text-slate-400">{formatDateTime(order.createdAt, lang)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold">{order.customer.name || t('common.customer')}</span>
        {order.customer.phone && (
          <a href={`tel:${order.customer.phone}`} className="inline-flex items-center gap-1 font-semibold text-brand-700">
            <Phone className="size-4" />
            {formatPhone(order.customer.phone)}
          </a>
        )}
        <span className="text-slate-500">{t(`parts.delivery.${order.delivery}`)}</span>
      </div>
      {order.address && (
        <p className="flex items-start gap-1.5 text-sm text-slate-700">
          <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />
          {order.address}
        </p>
      )}
      {order.customerNote && <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{order.customerNote}</p>}
      {(next || order.status !== 'completed') && order.status !== 'cancelled' && order.status !== 'completed' && (
        <div className="flex flex-wrap gap-2">
          {next && (
            <Button size="sm" loading={busy === next} disabled={!!busy} onClick={() => void setStatus(next)}>
              {nextLabel}
            </Button>
          )}
          {order.status === 'confirmed' && (
            <Button size="sm" variant="secondary" loading={busy === 'completed'} disabled={!!busy} onClick={() => void setStatus('completed')}>
              {t('action.complete')}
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
