'use client';

import {
  findPartCategory,
  findRegion,
  formatDateTime,
  formatPhone,
  formatPrice,
  localize,
  type BusinessDto,
  type Condition,
  type OfferDto,
  type PartRequestDetailDto,
} from '@avgo/shared';
import { BadgeCheck, Car, CircleCheck, Phone, Send, Store } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { RatingInline } from '@/components/cards';
import { ErrorNotice, useFeedback } from '@/components/client-ui';
import { OfferStatusBadge, RequestStatusBadge } from '@/components/status';
import { Alert, Badge, Button, Card, Field, LinkButton, PageSpinner, SectionHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { haptic, openExternal } from '@/lib/telegram';

export default function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, ready } = useAuth();
  const { data, error, loading, reload, setData } = useLoad(() => api.requests.get(id), [id, user?.id], ready);

  if (!ready || (loading && !data)) return <PageSpinner />;
  if (error || !data) return <ErrorNotice error={error} onRetry={reload} />;
  return <RequestView request={data} onChange={(r) => setData(r)} reload={reload} />;
}

function RequestView({ request, onChange, reload }: { request: PartRequestDetailDto; onChange(r: PartRequestDetailDto): void; reload(): void }) {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [closing, setClosing] = useState(false);
  const isOwner = !!user && request.customer?.id === user.id;
  const region = findRegion(request.regionSlug);
  const category = findPartCategory(request.categorySlug);

  async function close() {
    if (!(await confirm({ title: `${t('requests.close')}?`, confirmText: t('requests.close') }))) return;
    setClosing(true);
    try {
      const closed = await api.requests.close(request.id);
      onChange({ ...request, ...closed, offers: request.offers });
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setClosing(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-500">{t('requests.title')}</p>
            <h1 className="text-2xl font-bold tracking-tight">{request.title}</h1>
          </div>
          <RequestStatusBadge status={request.status} />
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {request.carLabel && (
            <Badge tone="blue">
              <Car className="size-3.5" />
              {request.carLabel}
            </Badge>
          )}
          {category && <Badge>{localize(category.name, lang)}</Badge>}
          {region && <Badge>{localize(region.name, lang)}</Badge>}
        </div>
        {request.description && <p className="whitespace-pre-line text-[15px] text-slate-700">{request.description}</p>}
        {request.images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {request.images.map((m) => (
              <a key={m.id} href={m.url} target="_blank" rel="noreferrer" className="size-24 overflow-hidden rounded-xl ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.thumbUrl} alt="" className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>{formatDateTime(request.createdAt, lang)}</span>
          {isOwner && request.status === 'open' && (
            <Button size="sm" variant="ghost" loading={closing} onClick={() => void close()}>
              {t('requests.close')}
            </Button>
          )}
        </div>
      </Card>

      {isOwner ? (
        <OffersForCustomer request={request} onChange={onChange} />
      ) : user ? (
        <SellerPanel request={request} reload={reload} />
      ) : (
        <Alert tone="blue">
          <Link href={`/login?next=/requests/${request.id}`} className="font-semibold underline">
            {t('action.login')}
          </Link>{' '}
          — {t('auth.required')}
        </Alert>
      )}
    </div>
  );
}

function OfferCard({ offer, children }: { offer: OfferDto; children?: React.ReactNode }) {
  const { t, lang } = useLang();
  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/b/${offer.business.slug}`} className="min-w-0">
          <span className="flex items-center gap-1 font-bold hover:text-brand-700">
            <Store className="size-4 shrink-0 text-slate-400" />
            <span className="truncate">{offer.business.name}</span>
            {offer.business.isVerified && <BadgeCheck className="size-4 shrink-0 text-brand-600" />}
          </span>
          <RatingInline avg={offer.business.ratingAvg} count={offer.business.ratingCount} className="text-xs" />
        </Link>
        <OfferStatusBadge status={offer.status} />
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-xl font-extrabold">{formatPrice(offer.price, lang)}</span>
        <span className="text-sm text-slate-500">{t(`condition.${offer.condition}`)}</span>
      </div>
      {offer.note && <p className="whitespace-pre-line text-sm text-slate-700">{offer.note}</p>}
      {offer.listingId && (
        <Link href={`/p/${offer.listingId}`} className="text-sm font-semibold text-brand-700">
          {t('common.more')} →
        </Link>
      )}
      {children}
    </Card>
  );
}

function OffersForCustomer({ request, onChange }: { request: PartRequestDetailDto; onChange(r: PartRequestDetailDto): void }) {
  const { t, errorText } = useLang();
  const { toast } = useFeedback();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function setStatus(offer: OfferDto, status: 'accepted' | 'rejected') {
    setBusyId(offer.id);
    try {
      const updated = await api.requests.setOfferStatus(offer.id, status);
      onChange({ ...request, offers: request.offers.map((o) => (o.id === updated.id ? updated : o)) });
      if (status === 'accepted') {
        haptic('success');
        toast(t('offer.status.accepted'));
      }
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <SectionHeader title={`${t('requests.offers')} (${request.offers.length})`} />
      {request.offers.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-slate-500 ring-1 ring-slate-200">{t('requests.noOffers')}</p>
      ) : (
        <div className="space-y-3">
          {request.offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer}>
              <div className="flex flex-wrap gap-2">
                {offer.status === 'active' && request.status === 'open' && (
                  <>
                    <Button size="sm" loading={busyId === offer.id} onClick={() => void setStatus(offer, 'accepted')}>
                      <CircleCheck className="size-4" />
                      {t('action.accept')}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busyId === offer.id} onClick={() => void setStatus(offer, 'rejected')}>
                      {t('action.reject')}
                    </Button>
                  </>
                )}
                {offer.status === 'accepted' && (
                  <>
                    <a href={`tel:${offer.business.phone}`} className="chip py-1.5">
                      <Phone className="size-4" />
                      {formatPhone(offer.business.phone)}
                    </a>
                    {offer.business.telegram && (
                      <button type="button" className="chip py-1.5" onClick={() => openExternal(`https://t.me/${offer.business.telegram}`)}>
                        <Send className="size-4 text-sky-500" />
                        {t('action.writeTelegram')}
                      </button>
                    )}
                  </>
                )}
              </div>
            </OfferCard>
          ))}
        </div>
      )}
    </section>
  );
}

function SellerPanel({ request, reload }: { request: PartRequestDetailDto; reload(): void }) {
  const { t, errorText } = useLang();
  const { toast } = useFeedback();
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), []);
  const sellers = (businesses.data ?? []).filter((b) => b.sellsParts && b.status === 'active');
  const myOffer = request.myOffer ?? null;
  const [chosenBusinessId, setBusinessId] = useState(myOffer?.business.id ?? '');
  const [price, setPrice] = useState(myOffer ? String(myOffer.price) : '');
  const [condition, setCondition] = useState<Condition>(myOffer?.condition ?? 'new');
  const [note, setNote] = useState(myOffer?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the request comes back with another offer of theirs (just sent, or sent from another device), the form shows it.
  const [shownOfferId, setShownOfferId] = useState(myOffer?.id ?? null);
  if ((myOffer?.id ?? null) !== shownOfferId) {
    setShownOfferId(myOffer?.id ?? null);
    if (myOffer) {
      setBusinessId(myOffer.business.id);
      setPrice(String(myOffer.price));
      setCondition(myOffer.condition);
      setNote(myOffer.note ?? '');
    }
  }
  // Until the seller picks one, the offer comes from their first shop.
  const businessId = chosenBusinessId || sellers[0]?.id || '';

  if (businesses.loading && !businesses.data) return <PageSpinner />;
  if (sellers.length === 0) {
    return (
      <Alert tone="blue">
        {t('biz.noBusiness')}.{' '}
        <Link href="/dashboard/new" className="font-semibold underline">
          {t('biz.create')}
        </Link>
      </Alert>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(price.replace(/\D/g, ''));
    if (!amount) {
      setError(t('biz.offerPrice'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.requests.offer(request.id, { businessId, price: amount, condition, note: note.trim() || undefined });
      haptic('success');
      toast(t('requests.offerSent'));
      reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!myOffer) return;
    setBusy(true);
    try {
      await api.requests.setOfferStatus(myOffer.id, 'withdrawn');
      reload();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const customer = request.customer;
  const accepted = myOffer?.status === 'accepted';

  return (
    <section className="space-y-4">
      {myOffer && (
        <>
          <SectionHeader title={t('requests.alreadyOffered')} />
          <OfferCard offer={myOffer}>
            {accepted && customer?.phone && (
              <a href={`tel:${customer.phone}`} className="chip py-1.5">
                <Phone className="size-4" />
                {customer.name ? `${customer.name}: ` : ''}
                {formatPhone(customer.phone)}
              </a>
            )}
            {myOffer.status === 'active' && (
              <Button size="sm" variant="ghost" loading={busy} onClick={() => void withdraw()}>
                {t('offer.withdraw')}
              </Button>
            )}
          </OfferCard>
        </>
      )}
      {request.status === 'open' && !accepted && (
        <form onSubmit={submit} className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">{t('requests.makeOffer')}</h2>
          {sellers.length > 1 && (
            <Field label={t('biz.select')}>
              <select className="field" value={businessId} onChange={(e) => setBusinessId(e.target.value)} disabled={!!myOffer}>
                {sellers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('biz.offerPrice')}>
              <input className="field" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d ]/g, ''))} required />
            </Field>
            <Field label={t('common.condition')}>
              <select className="field" value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
                <option value="new">{t('condition.new')}</option>
                <option value="used">{t('condition.used')}</option>
                <option value="refurbished">{t('condition.refurbished')}</option>
              </select>
            </Field>
          </div>
          <Field label={t('common.note')} optional optionalText={t('common.optional')}>
            <textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </Field>
          {error && <Alert>{error}</Alert>}
          <Button type="submit" block loading={busy}>
            {t('action.send')}
          </Button>
        </form>
      )}
      <LinkButton href="/dashboard" variant="ghost" size="sm">
        ← {t('nav.business')}
      </LinkButton>
    </section>
  );
}
