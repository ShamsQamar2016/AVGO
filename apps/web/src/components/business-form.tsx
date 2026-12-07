'use client';

import {
  DEFAULT_WORKING_HOURS,
  WEEKDAYS,
  findRegion,
  normalizePhone,
  type BusinessDto,
  type BusinessCreateInput,
  type MediaDto,
  type WorkingHours,
} from '@garago/shared';
import { LocateFixed } from 'lucide-react';
import { useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { LazyLocationPicker } from './lazy-map';
import { PhotoPicker } from './photo-picker';
import { RegionSelect } from './selects';
import { Alert, Button, Field, cx } from './ui';

/** Placeholder for the current logo, which the API exposes only as a URL. */
const CURRENT_LOGO = '__current';

export type BusinessFormValues = BusinessCreateInput;

function initialState(business?: BusinessDto) {
  const region = business?.regionSlug ?? 'toshkent-sh';
  const center = findRegion(region)!;
  return {
    name: business?.name ?? '',
    description: business?.description ?? '',
    sellsParts: business?.sellsParts ?? false,
    providesServices: business?.providesServices ?? true,
    phone: business?.phone ? business.phone.replace('+998', '') : '',
    telegram: business?.telegram ?? '',
    regionSlug: region,
    district: business?.district ?? '',
    address: business?.address ?? '',
    lat: business?.lat ?? center.lat,
    lng: business?.lng ?? center.lng,
    workingHours: business?.workingHours ?? DEFAULT_WORKING_HOURS,
    bays: business?.bays ?? 1,
    logo: business?.logoUrl ? [{ id: CURRENT_LOGO, url: business.logoUrl, thumbUrl: business.logoUrl, width: 0, height: 0 }] : ([] as MediaDto[]),
    photos: business?.photos ?? [],
  };
}

/** Create and edit form for a business; `onSubmit` receives API-ready values. */
export function BusinessForm({
  business,
  submitLabel,
  onSubmit,
}: {
  business?: BusinessDto;
  submitLabel: string;
  onSubmit(values: BusinessFormValues & { logoMediaId?: string | null }): Promise<void>;
}) {
  const { t, errorText } = useLang();
  const [v, setV] = useState(() => initialState(business));
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const movedPin = useRef(!!business);
  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => setV((prev) => ({ ...prev, [key]: value }));

  function changeRegion(slug: string) {
    const region = findRegion(slug);
    setV((prev) => ({
      ...prev,
      regionSlug: slug,
      // Until the owner places the pin, follow the region's center.
      ...(region && !movedPin.current ? { lat: region.lat, lng: region.lng } : {}),
    }));
  }

  function useMyLocation() {
    if (!('geolocation' in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        movedPin.current = true;
        setV((prev) => ({ ...prev, lat: Math.round(pos.coords.latitude * 1e6) / 1e6, lng: Math.round(pos.coords.longitude * 1e6) / 1e6 }));
        setLocating(false);
      },
      () => {
        setError(t('services.locationDenied'));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  function setHours(day: (typeof WEEKDAYS)[number], value: [string, string] | null) {
    setV((prev) => ({ ...prev, workingHours: { ...prev.workingHours, [day]: value } as WorkingHours }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const phone = normalizePhone(v.phone);
    if (!phone) {
      setError(t('errors.PHONE_INVALID'));
      return;
    }
    if (!v.sellsParts && !v.providesServices) {
      setError(t('biz.kind'));
      return;
    }
    for (const day of WEEKDAYS) {
      const range = v.workingHours[day];
      if (range && !(range[0] < range[1])) {
        setError(`${t(`day.${day}`)}: ${t('common.workingHours')}`);
        return;
      }
    }
    const logo = v.logo[0];
    setBusy(true);
    try {
      await onSubmit({
        name: v.name.trim(),
        // An empty string clears the field when editing.
        description: v.description.trim(),
        sellsParts: v.sellsParts,
        providesServices: v.providesServices,
        phone,
        telegram: v.telegram.trim() || null,
        regionSlug: v.regionSlug,
        district: v.district.trim(),
        address: v.address.trim(),
        lat: v.lat,
        lng: v.lng,
        workingHours: v.workingHours,
        bays: v.bays,
        // Unchanged logo: leave it out; removed: null; replaced: the new upload.
        ...(logo?.id === CURRENT_LOGO ? {} : { logoMediaId: logo ? logo.id : business?.logoUrl ? null : undefined }),
        photoMediaIds: v.photos.map((p) => p.id),
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-5">
        <Field label={t('biz.name')}>
          <input className="field" value={v.name} onChange={(e) => set('name', e.target.value)} required minLength={2} maxLength={80} />
        </Field>
        <Field group label={t('biz.kind')}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                ['providesServices', t('biz.providesServices')],
                ['sellsParts', t('biz.sellsParts')],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 font-medium transition', v[key] ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white')}>
                <input type="checkbox" className="size-5 accent-brand-600" checked={v[key]} onChange={(e) => set(key, e.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </Field>
        <Field label={t('common.description')} optional optionalText={t('common.optional')}>
          <textarea className="field min-h-24" value={v.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('common.phone')}>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
              <span className="border-r border-slate-200 px-3 text-[15px] font-semibold text-slate-600">+998</span>
              <input
                type="tel"
                inputMode="tel"
                className="min-w-0 flex-1 rounded-r-xl bg-transparent px-3 py-2.5 text-[15px] outline-none"
                value={v.phone}
                onChange={(e) => set('phone', e.target.value)}
                placeholder="90 123 45 67"
                required
              />
            </div>
          </Field>
          <Field label={t('biz.telegram')} optional optionalText={t('common.optional')}>
            <input className="field" value={v.telegram} onChange={(e) => set('telegram', e.target.value)} placeholder="@username" maxLength={40} />
          </Field>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">{t('biz.location')}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('common.region')}>
            <RegionSelect value={v.regionSlug} onChange={changeRegion} />
          </Field>
          <Field label={t('common.district')} optional optionalText={t('common.optional')}>
            <input className="field" value={v.district} onChange={(e) => set('district', e.target.value)} maxLength={100} />
          </Field>
        </div>
        <Field label={t('common.address')}>
          <input className="field" value={v.address} onChange={(e) => set('address', e.target.value)} required minLength={3} maxLength={200} />
        </Field>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-500">{t('biz.locationHint')}</p>
            <Button size="sm" variant="secondary" loading={locating} onClick={useMyLocation}>
              {!locating && <LocateFixed className="size-4" />}
              {t('biz.useMyLocation')}
            </Button>
          </div>
          <LazyLocationPicker
            value={{ lat: v.lat, lng: v.lng }}
            onChange={(p) => {
              movedPin.current = true;
              setV((prev) => ({ ...prev, ...p }));
            }}
            className="h-72"
          />
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">{t('common.workingHours')}</h2>
        <div className="space-y-2">
          {WEEKDAYS.map((day) => {
            const range = v.workingHours[day];
            return (
              <div key={day} className="flex flex-wrap items-center gap-3">
                <label className="flex w-36 items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    checked={!!range}
                    onChange={(e) => setHours(day, e.target.checked ? (DEFAULT_WORKING_HOURS[day] ?? ['09:00', '18:00']) : null)}
                  />
                  {t(`day.${day}`)}
                </label>
                {range ? (
                  <div className="flex items-center gap-2">
                    <input type="time" step={1800} className="field w-28 py-2" value={range[0]} onChange={(e) => setHours(day, [e.target.value, range[1]])} />
                    <span className="text-slate-400">—</span>
                    <input type="time" step={1800} className="field w-28 py-2" value={range[1]} onChange={(e) => setHours(day, [range[0], e.target.value])} />
                  </div>
                ) : (
                  <span className="text-sm text-slate-400">{t('common.closed')}</span>
                )}
              </div>
            );
          })}
        </div>
        {v.providesServices && (
          <Field label={t('biz.bays')} className="max-w-xs">
            <input type="number" min={1} max={50} className="field" value={v.bays} onChange={(e) => set('bays', Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
          </Field>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <Field group label={t('biz.logo')} optional optionalText={t('common.optional')}>
          <PhotoPicker value={v.logo} onChange={(logo) => set('logo', logo)} max={1} onError={(err) => setError(errorText(err))} />
        </Field>
        <Field group label={t('common.photos')} optional optionalText={t('common.optional')}>
          <PhotoPicker value={v.photos} onChange={(photos) => set('photos', photos)} max={8} onError={(err) => setError(errorText(err))} />
        </Field>
      </section>

      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" block loading={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
