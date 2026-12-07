'use client';

import { formatRating } from '@garago/shared';
import { CalendarCheck, Camera, ClipboardList, Eye, Package, ShoppingBag, Star, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { Alert, Card, LinkButton, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function DashboardOverview() {
  const { t } = useLang();
  const { business } = useBusiness();
  const { data: stats } = useLoad(() => api.businesses.stats(business.id), [business.id]);
  const base = `/dashboard/${business.id}`;

  const tiles = stats
    ? [
        business.sellsParts && { icon: Package, label: t('biz.stats.activeListings'), value: stats.activeListings, href: `${base}/listings` },
        business.sellsParts && { icon: Eye, label: t('biz.stats.views'), value: stats.listingViews, href: `${base}/listings` },
        business.sellsParts && { icon: ShoppingBag, label: t('biz.stats.newOrders'), value: stats.newOrders, href: `${base}/orders`, hot: stats.newOrders > 0 },
        business.sellsParts && { icon: ClipboardList, label: t('biz.stats.openRequests'), value: stats.openRequestsInRegion, href: `${base}/requests` },
        business.providesServices && {
          icon: CalendarCheck,
          label: t('biz.stats.pendingBookings'),
          value: stats.pendingBookings,
          href: `${base}/bookings`,
          hot: stats.pendingBookings > 0,
        },
        business.providesServices && { icon: CalendarCheck, label: t('biz.stats.todayBookings'), value: stats.todayBookings, href: `${base}/bookings` },
        { icon: Star, label: t('biz.stats.rating'), value: `${formatRating(stats.ratingCount ? stats.ratingAvg : null)} (${stats.ratingCount})`, href: `${base}/reviews` },
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-6">
      {!business.isVerified && <Alert tone="blue">{t('biz.pendingVerification')}</Alert>}

      {business.sellsParts && (
        <Link
          href={`${base}/listings/new`}
          className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-500 p-5 text-white shadow-lg shadow-brand-600/20 transition hover:brightness-110"
        >
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Camera className="size-7" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-lg font-bold">
              {t('biz.aiPhotoTitle')}
              <Sparkles className="size-4 text-accent-400" />
            </span>
            <span className="text-sm text-white/85">{t('biz.aiPhotoText')}</span>
          </span>
        </Link>
      )}

      {!stats ? (
        <Spinner />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((tile) => {
            if (!tile) return null;
            const Icon = tile.icon;
            return (
              <Link key={tile.label} href={tile.href} className="card space-y-2 p-4 transition hover:shadow-md">
                <span className={`flex size-9 items-center justify-center rounded-xl ${'hot' in tile && tile.hot ? 'bg-accent-500 text-white' : 'bg-brand-50 text-brand-600'}`}>
                  <Icon className="size-5" />
                </span>
                <p className="text-2xl font-extrabold tracking-tight">{tile.value}</p>
                <p className="text-xs font-medium text-slate-500">{tile.label}</p>
              </Link>
            );
          })}
        </div>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm text-slate-600">{t('ai.subtitle')}</p>
        <LinkButton href="/ai" variant="soft" size="sm">
          <Sparkles className="size-4" />
          {t('nav.assistant')}
        </LinkButton>
      </Card>
    </div>
  );
}
