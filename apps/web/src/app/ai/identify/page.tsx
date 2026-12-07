'use client';

import { findPartCategory, findServiceCategory, localize, toQueryString, type IdentifyResultDto, type MediaDto, type VehicleDto } from '@garago/shared';
import { ArrowRight, Camera, ClipboardList, RotateCcw, ScanSearch, Sparkles, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BusinessCard, ListingCard } from '@/components/cards';
import { PhotoPicker } from '@/components/photo-picker';
import { Alert, Badge, Button, Card, Field, LinkButton, PageTitle, SectionHeader, Spinner, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';

export default function IdentifyPage() {
  return (
    <RequireAuth>
      <Identify />
    </RequireAuth>
  );
}

const URGENCY_STYLE = {
  low: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  medium: 'border-amber-200 bg-amber-50 text-amber-900',
  high: 'border-red-200 bg-red-50 text-red-800',
} as const;

function Identify() {
  const { t, lang, errorText } = useLang();
  const vehicles = useLoad<VehicleDto[]>(() => api.me.vehicles(), []);
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [text, setText] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdentifyResultDto | null>(null);

  async function run() {
    if (!photos.length && !text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await api.ai.identify({
          mediaIds: photos.map((p) => p.id),
          text: text.trim() || undefined,
          vehicleId: vehicleId || undefined,
          lang,
        }),
      );
      haptic('success');
    } catch (err) {
      setError(errorText(err));
      haptic('error');
    } finally {
      setBusy(false);
    }
  }

  if (result) return <Result result={result} onReset={() => setResult(null)} />;

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('ai.identifyTitle')} subtitle={t('ai.identifyHint')} />
      <Card className="space-y-5 p-5 sm:p-6">
        <PhotoPicker value={photos} onChange={setPhotos} max={3} large disabled={busy} onError={(err) => setError(errorText(err))} />
        <Field label={t('common.description')} optional optionalText={t('common.optional')}>
          <textarea
            className="field min-h-20"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('ai.examples.customer.1')}
            maxLength={1000}
            disabled={busy}
          />
        </Field>
        {vehicles.data && vehicles.data.length > 0 && (
          <Field label={t('common.car')} optional optionalText={t('common.optional')}>
            <select className="field" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} disabled={busy}>
              <option value="">—</option>
              {vehicles.data.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {error && <Alert>{error}</Alert>}
        {busy ? (
          <div className="flex items-center justify-center gap-3 rounded-xl bg-brand-50 px-4 py-4 font-semibold text-brand-800">
            <Spinner className="size-5" />
            {t('biz.aiAnalyzing')}
          </div>
        ) : (
          <Button block size="lg" variant="accent" disabled={!photos.length && !text.trim()} onClick={() => void run()}>
            <ScanSearch className="size-5" />
            {t('ai.identifyButton')}
          </Button>
        )}
        <p className="text-center text-xs text-slate-400">{t('ai.disclaimer')}</p>
      </Card>
    </div>
  );
}

function Result({ result, onReset }: { result: IdentifyResultDto; onReset(): void }) {
  const { t, lang } = useLang();
  const partCategory = findPartCategory(result.partCategory);
  const serviceCategory = findServiceCategory(result.serviceCategory);
  const partsHref = `/parts?${toQueryString({ q: result.searchQuery ?? result.partName, category: partCategory?.slug })}`;
  const requestHref = `/requests/new?${toQueryString({ title: result.partName ?? result.searchQuery, category: partCategory?.slug })}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Sparkles className="size-6 text-accent-500" />
          {t('ai.identifyTitle')}
        </h1>
        <Button variant="secondary" size="sm" onClick={onReset}>
          <RotateCcw className="size-4" />
          {t('action.retry')}
        </Button>
      </div>

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {result.partName && <Badge tone="blue">{result.partName}</Badge>}
          {partCategory && <Badge>{localize(partCategory.name, lang)}</Badge>}
          {serviceCategory && <Badge tone="orange">{localize(serviceCategory.name, lang)}</Badge>}
        </div>
        <p className="text-[17px] leading-relaxed text-slate-800">{result.summary}</p>
        <div className={cx('flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold', URGENCY_STYLE[result.urgency])}>
          <TriangleAlert className="size-5 shrink-0" />
          {t('ai.urgency')}: {t(`ai.urgency.${result.urgency}`)}
        </div>
        {result.advice.length > 0 && (
          <div>
            <h2 className="mb-2 font-bold">{t('ai.advice')}</h2>
            <ul className="space-y-1.5">
              {result.advice.map((a, i) => (
                <li key={i} className="flex gap-2 text-[15px] text-slate-700">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-500" />
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {(result.partName || result.searchQuery) && (
            <LinkButton href={partsHref} size="sm">
              {t('nav.parts')} <ArrowRight className="size-4" />
            </LinkButton>
          )}
          {serviceCategory && (
            <LinkButton href={`/services?category=${serviceCategory.slug}`} size="sm" variant="secondary">
              {localize(serviceCategory.name, lang)} <ArrowRight className="size-4" />
            </LinkButton>
          )}
          {(result.partName || result.searchQuery) && (
            <LinkButton href={requestHref} size="sm" variant="ghost">
              <ClipboardList className="size-4" />
              {t('home.requestButton')}
            </LinkButton>
          )}
        </div>
        <p className="text-xs text-slate-400">{t('ai.disclaimer')}</p>
      </Card>

      {result.parts.length > 0 && (
        <section>
          <SectionHeader
            title={t('ai.foundParts')}
            action={
              <Link href={partsHref} className="text-sm font-semibold text-brand-700">
                {t('action.showAll')}
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {result.parts.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}

      {result.services.length > 0 && (
        <section>
          <SectionHeader title={t('ai.foundServices')} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {result.services.map((b) => (
              <BusinessCard key={b.id} business={b} />
            ))}
          </div>
        </section>
      )}

      <div className="flex justify-center">
        <Button variant="secondary" onClick={onReset}>
          <Camera className="size-5" />
          {t('action.takePhoto')}
        </Button>
      </div>
    </div>
  );
}
