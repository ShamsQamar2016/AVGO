'use client';

import { toQueryString, type VehicleDto } from '@avgo/shared';
import { Car, Search, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { CarPicker, PartCategorySelect, RegionSelect } from './selects';
import { Button, cx } from './ui';

export interface PartsParams {
  q?: string;
  category?: string;
  make?: string;
  model?: string;
  year?: number;
  condition?: string;
  region?: string;
  priceMin?: number;
  priceMax?: number;
  sort?: string;
  businessId?: string;
}

export function PartsFilters({ params }: { params: PartsParams }) {
  const { t } = useLang();
  const router = useRouter();
  const { user } = useAuth();
  const [q, setQ] = useState(params.q ?? '');
  const [priceMin, setPriceMin] = useState(params.priceMin ? String(params.priceMin) : '');
  const [priceMax, setPriceMax] = useState(params.priceMax ? String(params.priceMax) : '');
  const [open, setOpen] = useState(false);
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);

  // A new search in the address bar (back, forward, a link) replaces the typed text of what it changed.
  const [shown, setShown] = useState({ q: params.q, priceMin: params.priceMin, priceMax: params.priceMax });
  if (shown.q !== params.q || shown.priceMin !== params.priceMin || shown.priceMax !== params.priceMax) {
    setShown({ q: params.q, priceMin: params.priceMin, priceMax: params.priceMax });
    if (shown.q !== params.q) setQ(params.q ?? '');
    if (shown.priceMin !== params.priceMin) setPriceMin(params.priceMin ? String(params.priceMin) : '');
    if (shown.priceMax !== params.priceMax) setPriceMax(params.priceMax ? String(params.priceMax) : '');
  }
  useEffect(() => {
    if (!user) return;
    void api.me
      .vehicles()
      .then(setVehicles)
      .catch(() => undefined);
  }, [user]);

  const go = (patch: Partial<PartsParams>) => {
    const next = { ...params, ...patch };
    const qs = toQueryString(next);
    router.push(qs ? `/parts?${qs}` : '/parts');
  };

  const price = (value: string) => {
    const n = Number(value.replace(/\D/g, ''));
    return n > 0 ? n : undefined;
  };

  const activeCount = [params.category, params.make, params.condition, params.region, params.priceMin, params.priceMax].filter(Boolean).length;

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: q.trim() || undefined });
        }}
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('home.searchPlaceholder')}
            enterKeyHint="search"
            className="field pl-11"
            aria-label={t('action.search')}
          />
        </div>
        <Button type="submit" className="hidden sm:inline-flex">
          {t('action.search')}
        </Button>
        <Button variant="secondary" className="relative lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={t('action.filters')}>
          <SlidersHorizontal className="size-5" />
          <span className="hidden sm:inline">{t('action.filters')}</span>
          {activeCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">{activeCount}</span>
          )}
        </Button>
      </form>

      {vehicles.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {vehicles.map((v) => {
            const active = params.make === v.makeSlug && (params.model ?? null) === (v.modelSlug ?? null);
            return (
              <button
                key={v.id}
                type="button"
                className={cx('chip', active && 'chip-active')}
                onClick={() => go(active ? { make: undefined, model: undefined, year: undefined } : { make: v.makeSlug, model: v.modelSlug ?? undefined, year: v.year ?? undefined })}
              >
                <Car className="size-4" />
                {t('parts.forMyCar')}: {v.label}
              </button>
            );
          })}
        </div>
      )}

      <div className={cx('card grid-cols-1 gap-3 p-4 lg:grid lg:grid-cols-[repeat(4,minmax(0,1fr))]', open ? 'grid' : 'hidden')}>
        <PartCategorySelect
          aria-label={t('common.category')}
          value={params.category}
          emptyLabel={t('common.allCategories')}
          onChange={(v) => go({ category: v || undefined })}
        />
        <RegionSelect aria-label={t('common.region')} value={params.region} emptyLabel={t('common.allRegions')} onChange={(v) => go({ region: v || undefined })} />
        <select className="field" aria-label={t('common.condition')} value={params.condition ?? ''} onChange={(e) => go({ condition: e.target.value || undefined })}>
          <option value="">
            {t('common.condition')}: {t('common.all').toLowerCase()}
          </option>
          <option value="new">{t('condition.new')}</option>
          <option value="used">{t('condition.used')}</option>
          <option value="refurbished">{t('condition.refurbished')}</option>
        </select>
        <select className="field" aria-label={t('parts.sort')} value={params.sort ?? 'new'} onChange={(e) => go({ sort: e.target.value === 'new' ? undefined : e.target.value })}>
          <option value="new">{t('parts.sort.new')}</option>
          <option value="price_asc">{t('parts.sort.priceAsc')}</option>
          <option value="price_desc">{t('parts.sort.priceDesc')}</option>
        </select>
        <CarPicker
          className="lg:col-span-3"
          value={{ makeSlug: params.make ?? null, modelSlug: params.model ?? null, year: params.year ?? null }}
          onChange={(v) => go({ make: v.makeSlug ?? undefined, model: v.modelSlug ?? undefined, year: v.year ?? undefined })}
        />
        <form
          className="grid grid-cols-2 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go({ priceMin: price(priceMin), priceMax: price(priceMax) });
          }}
        >
          <input
            className="field"
            inputMode="numeric"
            placeholder={t('parts.priceMin')}
            value={priceMin}
            onChange={(e) => setPriceMin(e.target.value)}
            onBlur={() => price(priceMin) !== params.priceMin && go({ priceMin: price(priceMin) })}
          />
          <input
            className="field"
            inputMode="numeric"
            placeholder={t('parts.priceMax')}
            value={priceMax}
            onChange={(e) => setPriceMax(e.target.value)}
            onBlur={() => price(priceMax) !== params.priceMax && go({ priceMax: price(priceMax) })}
          />
          <button type="submit" hidden />
        </form>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => router.push(params.q ? `/parts?${toQueryString({ q: params.q })}` : '/parts')}
            className="inline-flex items-center gap-1 justify-self-start text-sm font-semibold text-slate-500 hover:text-slate-800 lg:col-span-4"
          >
            <X className="size-4" />
            {t('action.reset')}
          </button>
        )}
      </div>
    </div>
  );
}
