import { findPartCategory, findRegion, formatDateTime, formatPrice, localize } from '@avgo/shared';
import { BadgeCheck, Car, Eye, Hash, Store, Tag } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { AdminListingActions } from '@/components/admin-actions';
import { ConditionBadge, ListingCard, RatingInline } from '@/components/cards';
import { ContactButtons } from '@/components/contact-buttons';
import { Gallery } from '@/components/gallery';
import { OrderButton } from '@/components/order-button';
import { Alert, Badge, Card, SectionHeader } from '@/components/ui';
import { compatLabel, fullAddress, isNotFound } from '@/lib/format';
import { getServerApi } from '@/lib/server';

type Props = { params: Promise<{ id: string }> };

/** One API call per request, shared by generateMetadata and the page. */
const loadListing = cache(async (id: string) => {
  const { api } = await getServerApi();
  try {
    return await api.listings.get(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await loadListing((await params).id);
  if (!listing) return {};
  const { lang } = await getServerApi();
  const price = formatPrice(listing.price, lang);
  const about = listing.description.trim();
  return {
    title: listing.title,
    description: about ? `${price} — ${about.length > 150 ? `${about.slice(0, 149)}…` : about}` : price,
    openGraph: { title: listing.title, images: listing.images[0] ? [listing.images[0].url] : [] },
  };
}

export default async function ListingPage({ params }: Props) {
  const { id } = await params;
  const listing = await loadListing(id);
  if (!listing) notFound();
  const { t, lang } = await getServerApi();
  const category = findPartCategory(listing.categorySlug);
  const b = listing.business;
  const region = findRegion(b.regionSlug);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Gallery images={listing.images} alt={listing.title} />
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ConditionBadge condition={listing.condition} />
              {category && (
                <Link href={`/parts?category=${category.slug}`}>
                  <Badge tone="blue">{localize(category.name, lang)}</Badge>
                </Link>
              )}
            </div>
            <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-[28px]">{listing.title}</h1>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-3xl font-extrabold tracking-tight">{formatPrice(listing.price, lang)}</span>
              {listing.isNegotiable && <span className="text-base font-semibold text-slate-500">{t('common.negotiable')}</span>}
            </p>
          </div>

          {listing.status === 'sold' || listing.stock === 0 ? (
            <Alert tone="yellow">{t('biz.listingStatus.sold')}</Alert>
          ) : (
            <div className="space-y-2">
              <OrderButton listing={listing} />
              <p className="text-center text-xs text-slate-500">{t('parts.payOnPickup')}</p>
            </div>
          )}

          <Card className="space-y-3 p-4">
            <Link href={`/b/${b.slug}`} className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                {b.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.logoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <Store className="size-5" />
                )}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 font-bold text-slate-900">
                  <span className="truncate">{b.name}</span>
                  {b.isVerified && <BadgeCheck className="size-4 shrink-0 text-brand-600" />}
                </span>
                <RatingInline avg={b.ratingAvg} count={b.ratingCount} className="text-xs" />
              </span>
            </Link>
            <p className="text-sm text-slate-500">{fullAddress(b.address, [region && localize(region.name, lang)])}</p>
            <ContactButtons phone={b.phone} telegram={b.telegram} size="sm" />
          </Card>

          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {listing.brand && (
              <p className="flex items-center gap-2 text-slate-600">
                <Tag className="size-4 text-slate-400" />
                <span className="sr-only">{t('common.brand')}:</span>
                {listing.brand}
              </p>
            )}
            {listing.oemNumber && (
              <p className="flex items-center gap-2 text-slate-600">
                <Hash className="size-4 text-slate-400" />
                <span className="sr-only">{t('common.oem')}:</span>
                <span className="font-mono">{listing.oemNumber}</span>
              </p>
            )}
            {listing.views > 0 && (
              <p className="flex items-center gap-2 text-slate-600">
                <Eye className="size-4 text-slate-400" />
                {t('common.views', { count: listing.views })}
              </p>
            )}
            <p className="text-slate-500">{formatDateTime(listing.createdAt, lang)}</p>
          </div>

          {(listing.isUniversal || listing.compat.length > 0) && (
            <div>
              <h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-800">
                <Car className="size-4" />
                {t('common.fitsCars')}
              </h2>
              {listing.isUniversal ? (
                <Badge tone="green">{t('common.universal')}</Badge>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {listing.compat.map((c, i) => (
                    <Link
                      key={i}
                      href={`/parts?make=${c.makeSlug}${c.modelSlug ? `&model=${c.modelSlug}` : ''}${listing.categorySlug ? `&category=${listing.categorySlug}` : ''}`}
                      className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-200"
                    >
                      {compatLabel(c)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {listing.description && (
            <div>
              <h2 className="mb-2 font-semibold text-slate-800">{t('common.description')}</h2>
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{listing.description}</p>
            </div>
          )}

          <AdminListingActions listingId={listing.id} status={listing.status} />
        </div>
      </div>

      {listing.similar.length > 0 && (
        <section>
          <SectionHeader title={t('parts.similar')} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {listing.similar.slice(0, 8).map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
