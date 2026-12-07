'use client';

import { formatPrice, type ListingDto, type ListingStatus } from '@garago/shared';
import { Archive, Camera, CircleCheck, Eye, Package, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { ListingStatusBadge } from '@/components/status';
import { Button, LinkButton, Thumb, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

const TABS: ListingStatus[] = ['active', 'draft', 'sold', 'archived', 'blocked'];

export default function ListingsPage() {
  return (
    <Suspense>
      <Listings />
    </Suspense>
  );
}

function Listings() {
  const { t } = useLang();
  const { business } = useBusiness();
  const router = useRouter();
  const params = useSearchParams();
  const status = (TABS as string[]).includes(params.get('status') ?? '') ? (params.get('status') as ListingStatus) : 'active';
  const list = usePaged((page) => api.businesses.listings(business.id, { status, page }), [business.id, status]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {TABS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => router.replace(`/dashboard/${business.id}/listings${s === 'active' ? '' : `?status=${s}`}`)}
              className={cx('chip py-1.5', s === status && 'chip-active')}
            >
              {t(`biz.listingStatus.${s}`)}
            </button>
          ))}
        </div>
        <LinkButton href={`/dashboard/${business.id}/listings/new`}>
          <Camera className="size-5" />
          {t('biz.newListing')}
        </LinkButton>
      </div>
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{
          icon: <Package className="size-6" />,
          title: t('common.empty'),
          action: status === 'active' ? <LinkButton href={`/dashboard/${business.id}/listings/new`}>{t('biz.newListing')}</LinkButton> : undefined,
        }}
      >
        {list.items.map((l) => (
          <ListingRow key={l.id} listing={l} onChanged={(next) => (next.status === status ? list.replace(next) : list.remove(next.id))} onRemoved={() => list.remove(l.id)} />
        ))}
      </PagedList>
    </div>
  );
}

function ListingRow({ listing, onChanged, onRemoved }: { listing: ListingDto; onChanged(l: ListingDto): void; onRemoved(): void }) {
  const { t, lang, errorText } = useLang();
  const { business } = useBusiness();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);

  async function act(fn: () => Promise<ListingDto | void>, removed = false) {
    setBusy(true);
    try {
      const result = await fn();
      if (removed) onRemoved();
      else if (result) onChanged(result);
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const restore = () =>
    // A sold-out listing comes back with one item in stock.
    act(() => api.listings.update(listing.id, { status: 'active', ...(listing.stock === 0 ? { stock: 1 } : {}) }));

  return (
    <div className="card flex gap-3 p-3 sm:p-4">
      <Thumb src={listing.images[0]?.thumbUrl} alt="" className="size-20 shrink-0 rounded-xl" icon={<Package className="size-6" />} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/dashboard/${business.id}/listings/${listing.id}`} className="line-clamp-2 font-semibold hover:text-brand-700">
            {listing.title}
          </Link>
          <ListingStatusBadge status={listing.status} />
        </div>
        <p className="text-sm">
          <span className="font-bold">{formatPrice(listing.price, lang)}</span>
          <span className="text-slate-500"> · {t('common.stockCount', { count: listing.stock })}</span>
          <span className="ml-2 inline-flex items-center gap-1 text-slate-400">
            <Eye className="size-3.5" />
            {listing.views}
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <LinkButton href={`/dashboard/${business.id}/listings/${listing.id}`} size="sm" variant="secondary">
            <Pencil className="size-3.5" />
            {t('action.edit')}
          </LinkButton>
          {listing.status === 'active' && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => void act(() => api.listings.update(listing.id, { status: 'sold' }))}>
              <CircleCheck className="size-3.5" />
              {t('action.markSold')}
            </Button>
          )}
          {(listing.status === 'sold' || listing.status === 'archived' || listing.status === 'draft') && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => void restore()}>
              <RotateCcw className="size-3.5" />
              {listing.status === 'draft' ? t('action.publish') : t('action.restore')}
            </Button>
          )}
          {listing.status !== 'archived' && listing.status !== 'blocked' && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void act(() => api.listings.update(listing.id, { status: 'archived' }))}>
              <Archive className="size-3.5" />
              {t('action.archive')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-red-600 hover:bg-red-50"
            disabled={busy}
            onClick={async () => {
              if (await confirm({ title: t('biz.deleteListingConfirm'), danger: true, confirmText: t('action.delete') })) {
                void act(() => api.listings.remove(listing.id), true);
              }
            }}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
