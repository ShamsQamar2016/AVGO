'use client';

import { formatDateTime, formatPrice, type OrderDto } from '@garago/shared';
import { Package, PackageX, Phone } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { ReviewButton } from '@/components/review-button';
import { OrderStatusBadge } from '@/components/status';
import { Button, LinkButton, PageTitle, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function MyOrdersPage() {
  return (
    <RequireAuth>
      <MyOrders />
    </RequireAuth>
  );
}

function MyOrders() {
  const { t } = useLang();
  const list = usePaged((page) => api.me.orders({ page }), []);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('me.orders')} />
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ icon: <PackageX className="size-6" />, title: t('common.empty'), action: <LinkButton href="/parts">{t('nav.parts')}</LinkButton> }}
      >
        {list.items.map((o) => (
          <OrderRow key={o.id} order={o} onChange={list.replace} />
        ))}
      </PagedList>
    </div>
  );
}

function OrderRow({ order, onChange }: { order: OrderDto; onChange(o: OrderDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const cancellable = order.status === 'new' || order.status === 'confirmed';

  async function cancel() {
    if (!(await confirm({ title: `${t('action.cancel')}?`, danger: true, confirmText: t('action.cancel') }))) return;
    setBusy(true);
    try {
      onChange(await api.orders.setStatus(order.id, 'cancelled'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const title = order.listing.id ? (
    <Link href={`/p/${order.listing.id}`} className="font-bold hover:text-brand-700">
      {order.listing.title}
    </Link>
  ) : (
    <span className="font-bold">{order.listing.title}</span>
  );

  return (
    <div className="card space-y-3 p-4">
      <div className="flex gap-3">
        <Thumb src={order.listing.imageUrl} alt="" className="size-16 shrink-0 rounded-xl" icon={<Package className="size-6" />} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">{title}</div>
            <OrderStatusBadge status={order.status} />
          </div>
          <Link href={`/b/${order.business.slug}`} className="text-sm text-slate-600 hover:text-brand-700">
            {order.business.name}
          </Link>
          <p className="mt-1 text-sm">
            <span className="font-bold">{formatPrice(order.total, lang)}</span>
            <span className="text-slate-500">
              {' '}
              · {order.quantity} × {formatPrice(order.unitPrice, lang)} · {t(`parts.delivery.${order.delivery}`)}
            </span>
          </p>
          <p className="text-xs text-slate-400">{formatDateTime(order.createdAt, lang)}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${order.business.phone}`} className="chip py-1.5">
          <Phone className="size-4" />
          {t('action.call')}
        </a>
        {order.canReview && <ReviewButton businessId={order.business.id} orderId={order.id} size="sm" variant="soft" onDone={() => onChange({ ...order, canReview: false })} />}
        {cancellable && (
          <Button size="sm" variant="dangerGhost" loading={busy} onClick={() => void cancel()}>
            {t('action.cancel')}
          </Button>
        )}
      </div>
    </div>
  );
}
