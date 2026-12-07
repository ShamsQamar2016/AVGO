'use client';

import { formatPrice, type CompatDto, type Condition, type ListingCreateInput, type MediaDto } from '@garago/shared';
import { Plus, TrendingUp, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';
import { compatLabel } from '@/lib/format';
import { useDebounced, useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { PhotoPicker } from './photo-picker';
import { MakeSelect, ModelSelect, PartCategorySelect, YearSelect } from './selects';
import { Alert, Button, Field, cx } from './ui';

export interface ListingFormState {
  title: string;
  description: string;
  categorySlug: string;
  condition: Condition;
  price: string;
  isNegotiable: boolean;
  stock: number;
  brand: string;
  oemNumber: string;
  isUniversal: boolean;
  compat: CompatDto[];
  images: MediaDto[];
}

export const EMPTY_LISTING: ListingFormState = {
  title: '',
  description: '',
  categorySlug: '',
  condition: 'new',
  price: '',
  isNegotiable: false,
  stock: 1,
  brand: '',
  oemNumber: '',
  isUniversal: false,
  compat: [],
  images: [],
};

export type ListingFormValues = Omit<ListingCreateInput, 'businessId' | 'status'>;

const groupDigits = (value: string) => value.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Fields of a listing; the same form creates (after the AI draft) and edits. */
export function ListingForm({
  initial,
  submitLabel,
  onSubmit,
  onSaveDraft,
}: {
  initial: ListingFormState;
  submitLabel: string;
  onSubmit(values: ListingFormValues): Promise<void>;
  onSaveDraft?(values: ListingFormValues): Promise<void>;
}) {
  const { t, lang, errorText } = useLang();
  const [v, setV] = useState<ListingFormState>({ ...initial, price: groupDigits(initial.price) });
  const [busy, setBusy] = useState<'publish' | 'draft' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newCar, setNewCar] = useState<CompatDto>({ makeSlug: '', modelSlug: null, yearFrom: null, yearTo: null });
  const set = <K extends keyof ListingFormState>(key: K, value: ListingFormState[K]) => setV((prev) => ({ ...prev, [key]: value }));

  // What similar parts cost on Garago right now: helps the seller price quickly.
  const statsKey = useDebounced(`${v.categorySlug}|${v.compat[0]?.makeSlug ?? ''}|${v.compat[0]?.modelSlug ?? ''}`, 400);
  const stats = useLoad(
    () => {
      const [category, make, model] = statsKey.split('|');
      return api.listings.priceStats({ category: category || undefined, make: make || undefined, model: model || undefined });
    },
    [statsKey],
    !!v.categorySlug,
  );

  function addCar() {
    if (!newCar.makeSlug) return;
    const yearFrom = newCar.yearFrom && newCar.yearTo && newCar.yearFrom > newCar.yearTo ? newCar.yearTo : newCar.yearFrom;
    const yearTo = newCar.yearFrom && newCar.yearTo && newCar.yearFrom > newCar.yearTo ? newCar.yearFrom : newCar.yearTo;
    set('compat', [...v.compat, { ...newCar, yearFrom, yearTo }].slice(0, 30));
    setNewCar({ makeSlug: '', modelSlug: null, yearFrom: null, yearTo: null });
  }

  function values(): ListingFormValues | null {
    const price = Number(v.price.replace(/\D/g, ''));
    if (v.title.trim().length < 3) {
      setError(t('common.title'));
      return null;
    }
    if (!v.categorySlug) {
      setError(t('common.category'));
      return null;
    }
    if (!Number.isFinite(price) || v.price.trim() === '') {
      setError(t('common.price'));
      return null;
    }
    return {
      title: v.title.trim(),
      description: v.description.trim(),
      categorySlug: v.categorySlug,
      condition: v.condition,
      price,
      isNegotiable: v.isNegotiable,
      stock: v.stock,
      brand: v.brand.trim() || undefined,
      oemNumber: v.oemNumber.trim() || undefined,
      isUniversal: v.isUniversal,
      compat: v.isUniversal ? [] : v.compat,
      mediaIds: v.images.map((m) => m.id),
    };
  }

  async function run(kind: 'publish' | 'draft') {
    setError(null);
    const out = values();
    if (!out) return;
    setBusy(kind);
    try {
      await (kind === 'draft' && onSaveDraft ? onSaveDraft(out) : onSubmit(out));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  const s = stats.data;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run('publish');
      }}
    >
      <section className="card space-y-4 p-5">
        <Field group label={t('common.photos')}>
          <PhotoPicker value={v.images} onChange={(images) => set('images', images)} max={10} onError={(err) => setError(errorText(err))} />
        </Field>
        <Field label={t('common.title')}>
          <input className="field" value={v.title} onChange={(e) => set('title', e.target.value)} maxLength={120} required />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('common.category')}>
            <PartCategorySelect value={v.categorySlug} onChange={(c) => set('categorySlug', c)} emptyLabel="—" required />
          </Field>
          <Field group label={t('common.condition')}>
            <div className="grid grid-cols-3 gap-1.5">
              {(['new', 'used', 'refurbished'] as const).map((c) => (
                <button key={c} type="button" onClick={() => set('condition', c)} className={cx('chip justify-center px-2 text-xs sm:text-sm', v.condition === c && 'chip-active')}>
                  {t(`condition.${c}`)}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <Field label={`${t('common.price')} (${formatPrice(0, lang).replace(/^0\s/, '')})`}>
            <input className="field text-lg font-bold" inputMode="numeric" value={v.price} onChange={(e) => set('price', groupDigits(e.target.value))} placeholder="0" required />
          </Field>
          <Field label={t('common.stock')}>
            <input type="number" min={0} max={10000} className="field" value={v.stock} onChange={(e) => set('stock', Math.max(0, Math.min(10000, Number(e.target.value) || 0)))} />
          </Field>
        </div>
        {s && s.count > 0 && s.min != null && s.max != null && s.median != null && (
          <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
            <TrendingUp className="mt-0.5 size-4 shrink-0" />
            {t('biz.priceHint', { min: formatPrice(s.min, lang), max: formatPrice(s.max, lang), median: formatPrice(s.median, lang) })}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-brand-600" checked={v.isNegotiable} onChange={(e) => set('isNegotiable', e.target.checked)} />
          {t('common.negotiable')}
        </label>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">{t('common.fitsCars')}</h2>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-brand-600" checked={v.isUniversal} onChange={(e) => set('isUniversal', e.target.checked)} />
          {t('common.universal')}
        </label>
        {!v.isUniversal && (
          <>
            {v.compat.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {v.compat.map((c, i) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 py-1 pl-2.5 pr-1 text-sm font-medium text-brand-800">
                    {compatLabel(c)}
                    <button
                      type="button"
                      onClick={() => set('compat', v.compat.filter((_, j) => j !== i))}
                      className="rounded p-0.5 hover:bg-brand-100"
                      aria-label={t('action.delete')}
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t('biz.compatHint')}</p>
            )}
            <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <MakeSelect value={newCar.makeSlug} emptyLabel={t('common.make')} onChange={(makeSlug) => setNewCar({ ...newCar, makeSlug, modelSlug: null })} aria-label={t('common.make')} />
              <ModelSelect
                makeSlug={newCar.makeSlug}
                value={newCar.modelSlug}
                emptyLabel={t('common.anyModel')}
                onChange={(modelSlug) => setNewCar({ ...newCar, modelSlug: modelSlug || null })}
                aria-label={t('common.model')}
              />
              <YearSelect value={newCar.yearFrom ? String(newCar.yearFrom) : ''} emptyLabel={t('biz.yearFrom')} onChange={(y) => setNewCar({ ...newCar, yearFrom: y ? Number(y) : null })} aria-label={t('biz.yearFrom')} />
              <YearSelect value={newCar.yearTo ? String(newCar.yearTo) : ''} emptyLabel={t('biz.yearTo')} onChange={(y) => setNewCar({ ...newCar, yearTo: y ? Number(y) : null })} aria-label={t('biz.yearTo')} />
              <Button variant="soft" onClick={addCar} disabled={!newCar.makeSlug}>
                <Plus className="size-4" />
                {t('action.add')}
              </Button>
            </div>
          </>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('common.brand')} optional optionalText={t('common.optional')}>
            <input className="field" value={v.brand} onChange={(e) => set('brand', e.target.value)} maxLength={60} />
          </Field>
          <Field label={t('common.oem')} optional optionalText={t('common.optional')}>
            <input className="field font-mono" value={v.oemNumber} onChange={(e) => set('oemNumber', e.target.value)} maxLength={60} />
          </Field>
        </div>
        <Field label={t('common.description')} optional optionalText={t('common.optional')}>
          <textarea className="field min-h-28" value={v.description} onChange={(e) => set('description', e.target.value)} maxLength={3000} />
        </Field>
      </section>

      {error && <Alert>{error}</Alert>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" size="lg" className="sm:flex-1" loading={busy === 'publish'} disabled={!!busy}>
          {submitLabel}
        </Button>
        {onSaveDraft && (
          <Button size="lg" variant="secondary" loading={busy === 'draft'} disabled={!!busy} onClick={() => void run('draft')}>
            {t('biz.saveDraft')}
          </Button>
        )}
      </div>
    </form>
  );
}
