'use client';

import {
  findPartCategory,
  findRegion,
  findServiceCategory,
  formatDistance,
  formatPrice,
  formatRating,
  isOpenAt,
  localize,
  type BusinessDto,
  type ListingDto,
} from '@garago/shared';
import { BadgeCheck, MapPin, Package, Star, Store } from 'lucide-react';
import Link from 'next/link';
import { fullAddress } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { CategoryIcon } from './icons';
import { Badge, Thumb, cx } from './ui';

export function ConditionBadge({ condition }: { condition: ListingDto['condition'] }) {
  const { t } = useLang();
  return <Badge tone={condition === 'new' ? 'green' : condition === 'used' ? 'gray' : 'yellow'}>{t(`condition.${condition}`)}</Badge>;
}

export function ListingCard({ listing, compact = false }: { listing: ListingDto; compact?: boolean }) {
  const { t, lang } = useLang();
  const image = listing.images[0];
  const region = findRegion(listing.business.regionSlug);
  return (
    <Link
      href={`/p/${listing.id}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <Thumb
          src={image?.thumbUrl}
          alt={listing.title}
          className="size-full transition duration-300 group-hover:scale-[1.03]"
          icon={<CategoryIcon icon={findPartCategory(listing.categorySlug)?.icon ?? 'other'} className="size-10" />}
        />
        <div className="absolute left-2 top-2">
          <ConditionBadge condition={listing.condition} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">{listing.title}</p>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
          <span className="text-base font-extrabold text-slate-900">{formatPrice(listing.price, lang)}</span>
          {listing.isNegotiable && <span className="text-xs font-medium text-slate-500">{t('common.negotiable')}</span>}
        </p>
        {!compact && (
          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
            <Store className="size-3.5 shrink-0" />
            <span className="truncate">
              {listing.business.name}
              {region ? ` · ${localize(region.name, lang)}` : ''}
            </span>
          </p>
        )}
      </div>
    </Link>
  );
}

export function RatingInline({ avg, count, className }: { avg: number; count: number; className?: string }) {
  const { t } = useLang();
  return (
    <span className={cx('inline-flex items-center gap-1 text-sm', className)}>
      <Star className={cx('size-4', count ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
      <span className="font-semibold text-slate-800">{formatRating(count ? avg : null)}</span>
      <span className="text-slate-400">({t('common.reviewsCount', { count })})</span>
    </span>
  );
}

export function BusinessCard({ business }: { business: BusinessDto }) {
  const { t, lang } = useLang();
  const region = findRegion(business.regionSlug);
  const open = isOpenAt(business.workingHours);
  const cover = business.coverUrl ?? business.photos[0]?.thumbUrl ?? null;
  return (
    <Link href={`/b/${business.slug}`} className="card group flex gap-3 p-3 transition hover:shadow-md sm:p-4">
      <Thumb
        src={business.logoUrl ?? cover}
        alt={business.name}
        className="size-20 shrink-0 rounded-xl sm:size-24"
        icon={<Store className="size-8" />}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-1.5">
          <p className="line-clamp-2 font-bold leading-snug text-slate-900 group-hover:text-brand-700">{business.name}</p>
          {business.isVerified && <BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand-600" aria-label={t('common.verified')} />}
        </div>
        <RatingInline avg={business.ratingAvg} count={business.ratingCount} />
        <p className="flex items-center gap-1 truncate text-xs text-slate-500">
          <MapPin className="size-3.5 shrink-0" />
          <span className="truncate">
            {business.distanceKm != null && <b className="font-semibold text-slate-700">{formatDistance(business.distanceKm, lang)} · </b>}
            {fullAddress(business.address, [region && localize(region.name, lang)])}
          </span>
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <Badge tone={open ? 'green' : 'gray'}>{open ? t('common.openNow') : t('common.closedNow')}</Badge>
          {business.minPrice != null && <Badge tone="blue">{t('common.priceFrom', { price: formatPrice(business.minPrice, lang) })}</Badge>}
          {business.serviceCategories.slice(0, 2).map((slug) => {
            const cat = findServiceCategory(slug);
            return cat ? (
              <Badge key={slug} className="hidden sm:inline-flex">
                {localize(cat.name, lang)}
              </Badge>
            ) : null;
          })}
          {business.sellsParts && !business.providesServices && (
            <Badge tone="orange">
              <Package className="size-3" />
              {t('nav.parts')}
            </Badge>
          )}
        </div>
      </div>
    </Link>
  );
}
