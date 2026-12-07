import {
  WEEKDAYS,
  findRegion,
  findServiceCategory,
  formatDateTime,
  formatPrice,
  isOpenAt,
  localize,
  tashkentDate,
  weekdayOf,
  type OfferingDto,
} from '@garago/shared';
import { ArrowRight, BadgeCheck, Clock, MapPin, MessageSquareText, Store } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { BookingButton } from '@/components/booking-button';
import { ListingCard, RatingInline } from '@/components/cards';
import { ContactButtons } from '@/components/contact-buttons';
import { CategoryIcon } from '@/components/icons';
import { SinglePointMap } from '@/components/lazy-map';
import { ReviewButton } from '@/components/review-button';
import { Badge, Card, SectionHeader, Stars, cx } from '@/components/ui';
import { fullAddress, isNotFound } from '@/lib/format';
import { getServerApi } from '@/lib/server';

type Props = { params: Promise<{ slug: string }> };

const loadBusiness = cache(async (slug: string) => {
  const { api } = await getServerApi();
  try {
    return await api.businesses.get(slug);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const business = await loadBusiness((await params).slug);
  if (!business) return {};
  return {
    title: business.name,
    description: business.description?.slice(0, 160) ?? business.address,
    openGraph: { title: business.name, images: business.coverUrl ? [business.coverUrl] : business.logoUrl ? [business.logoUrl] : [] },
  };
}

function priceRange(o: OfferingDto, lang: Parameters<typeof formatPrice>[1], fromLabel: (price: string) => string) {
  if (o.priceFrom != null && o.priceTo != null && o.priceTo !== o.priceFrom) {
    return `${formatPrice(o.priceFrom, lang).replace(/\s\S+$/, '')} – ${formatPrice(o.priceTo, lang)}`;
  }
  if (o.priceFrom != null) return o.priceTo === o.priceFrom ? formatPrice(o.priceFrom, lang) : fromLabel(formatPrice(o.priceFrom, lang));
  if (o.priceTo != null) return formatPrice(o.priceTo, lang);
  return null;
}

export default async function BusinessPage({ params }: Props) {
  const { slug } = await params;
  const business = await loadBusiness(slug);
  if (!business) notFound();
  const { api, t, lang } = await getServerApi();
  const parts = business.sellsParts ? await api.listings.search({ businessId: business.id, pageSize: 8 }).catch(() => null) : null;

  const region = findRegion(business.regionSlug);
  const open = isOpenAt(business.workingHours);
  const today = weekdayOf(tashkentDate());
  const cover = business.coverUrl ?? business.photos[0]?.url ?? null;
  const fromLabel = (price: string) => t('common.priceFrom', { price });

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200">
        <div className="relative h-36 bg-gradient-to-br from-brand-700 to-brand-500 sm:h-52">
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="size-full object-cover" />
          )}
        </div>
        <div className="space-y-4 px-4 pb-5 sm:px-6">
          <div className="relative -mt-10 flex items-end gap-4">
            <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-slate-400 shadow-md ring-4 ring-white sm:size-24">
              {business.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={business.logoUrl} alt="" className="size-full object-cover" />
              ) : (
                <Store className="size-9" />
              )}
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
              {business.name}
              {business.isVerified && <BadgeCheck className="size-6 shrink-0 text-brand-600" aria-label={t('common.verified')} />}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <RatingInline avg={business.ratingAvg} count={business.ratingCount} />
              <Badge tone={open ? 'green' : 'gray'}>{open ? t('common.openNow') : t('common.closedNow')}</Badge>
              {business.isVerified && <Badge tone="blue">{t('common.verified')}</Badge>}
            </div>
            <p className="flex items-start gap-1.5 text-[15px] text-slate-600">
              <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <span>{fullAddress(business.address, [business.district, region && localize(region.name, lang)])}</span>
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {business.providesServices && (
              <BookingButton businessId={business.id} workingHours={business.workingHours} offerings={business.offerings} />
            )}
            <ContactButtons phone={business.phone} telegram={business.telegram} lat={business.lat} lng={business.lng} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          {business.providesServices && (
            <section>
              <SectionHeader title={t('services.offerings')} />
              {business.offerings.length === 0 ? (
                <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">{t('services.noOfferings')}</p>
              ) : (
                <Card className="divide-y divide-slate-100">
                  {business.offerings.map((o) => {
                    const cat = findServiceCategory(o.categorySlug);
                    const price = priceRange(o, lang, fromLabel);
                    return (
                      <div key={o.id} className="flex items-center gap-3 p-4">
                        <span className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:flex">
                          <CategoryIcon icon={cat?.icon ?? 'other'} className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900">{o.name}</p>
                          {o.description && <p className="line-clamp-2 text-sm text-slate-500">{o.description}</p>}
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm">
                            {price && <span className="font-bold text-slate-900">{price}</span>}
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Clock className="size-3.5" />
                              {t('common.minutes', { n: o.durationMin })}
                            </span>
                          </p>
                        </div>
                        <BookingButton
                          businessId={business.id}
                          workingHours={business.workingHours}
                          offerings={business.offerings}
                          offeringId={o.id}
                          variant="soft"
                          size="sm"
                          label={t('action.bookShort')}
                        />
                      </div>
                    );
                  })}
                </Card>
              )}
            </section>
          )}

          {parts && parts.items.length > 0 && (
            <section>
              <SectionHeader
                title={t('services.partsInShop')}
                action={
                  <Link href={`/parts?businessId=${business.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                    {t('action.showAll')} ({business.listingsCount}) <ArrowRight className="size-4" />
                  </Link>
                }
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {parts.items.map((l) => (
                  <ListingCard key={l.id} listing={l} compact />
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHeader
              title={`${t('common.reviews')} (${business.ratingCount})`}
              action={<ReviewButton businessId={business.id} size="sm" />}
            />
            {business.reviews.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">{t('review.none')}</p>
            ) : (
              <div className="space-y-3">
                {business.reviews.map((r) => (
                  <Card key={r.id} className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{r.author.name || t('common.customer')}</span>
                      <span className="text-xs text-slate-400">{formatDateTime(r.createdAt, lang).split(',')[0]}</span>
                    </div>
                    <Stars value={r.rating} />
                    {r.text && <p className="whitespace-pre-line text-[15px] text-slate-700">{r.text}</p>}
                    {r.reply && (
                      <div className="rounded-xl bg-slate-50 p-3 text-sm">
                        <p className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
                          <MessageSquareText className="size-4" />
                          {t('review.reply')}
                        </p>
                        <p className="whitespace-pre-line text-slate-600">{r.reply}</p>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </section>

          {business.description && (
            <section>
              <SectionHeader title={t('services.about')} />
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{business.description}</p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 flex items-center gap-2 font-bold">
              <Clock className="size-4" />
              {t('common.workingHours')}
            </h2>
            <dl className="space-y-1.5 text-sm">
              {WEEKDAYS.map((d) => {
                const hours = business.workingHours[d];
                return (
                  <div key={d} className={cx('flex justify-between rounded-lg px-2 py-1', d === today && 'bg-brand-50 font-semibold text-brand-800')}>
                    <dt>{t(`day.${d}`)}</dt>
                    <dd className={hours ? '' : 'text-slate-400'}>{hours ? `${hours[0]} – ${hours[1]}` : t('common.closed')}</dd>
                  </div>
                );
              })}
            </dl>
          </Card>
          <SinglePointMap lat={business.lat} lng={business.lng} title={business.name} className="h-64" />
          {business.photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {business.photos.map((p) => (
                <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumbUrl} alt="" className="aspect-square w-full object-cover" loading="lazy" />
                </a>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
