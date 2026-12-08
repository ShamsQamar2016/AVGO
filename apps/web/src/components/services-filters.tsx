'use client';

import { SERVICE_CATEGORIES, localize, toQueryString, type BusinessDto } from '@avgo/shared';
import { List, LocateFixed, Map as MapIcon, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useFeedback } from './client-ui';
import { CategoryIcon } from './icons';
import { RegionSelect } from './selects';
import { LazyPointsMap } from './lazy-map';
import { Button, cx } from './ui';

export interface ServicesParams {
  q?: string;
  category?: string;
  region?: string;
  sort?: 'rating' | 'distance' | 'new';
  lat?: number;
  lng?: number;
  view?: 'map';
}

export function ServicesFilters({ params }: { params: ServicesParams }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const { toast } = useFeedback();
  const [q, setQ] = useState(params.q ?? '');
  const [locating, setLocating] = useState(false);
  // A new search in the address bar (back, forward, a link) replaces the typed text.
  const [shownQ, setShownQ] = useState(params.q);
  if (shownQ !== params.q) {
    setShownQ(params.q);
    setQ(params.q ?? '');
  }

  const go = (patch: Partial<ServicesParams>) => {
    const qs = toQueryString({ ...params, ...patch });
    router.push(qs ? `/services?${qs}` : '/services');
  };

  function nearMe() {
    if (!('geolocation' in navigator)) {
      toast(t('services.locationDenied'), 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        // Three decimals (~100 m) is enough for sorting and keeps URLs tidy.
        const round = (n: number) => Math.round(n * 1000) / 1000;
        go({ lat: round(pos.coords.latitude), lng: round(pos.coords.longitude), sort: 'distance', region: undefined });
      },
      () => {
        setLocating(false);
        toast(t('services.locationDenied'), 'error');
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }

  const near = params.sort === 'distance' && params.lat != null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form
          className="relative min-w-[220px] flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            go({ q: q.trim() || undefined });
          }}
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('common.search')}
            enterKeyHint="search"
            className="field pl-11"
            aria-label={t('action.search')}
          />
        </form>
        <RegionSelect
          aria-label={t('common.region')}
          className="w-auto min-w-[170px] flex-1 sm:flex-none"
          value={params.region}
          emptyLabel={t('common.allRegions')}
          onChange={(v) => go({ region: v || undefined, ...(near ? { sort: undefined, lat: undefined, lng: undefined } : {}) })}
        />
        <Button variant={near ? 'primary' : 'secondary'} loading={locating} onClick={near ? () => go({ sort: undefined, lat: undefined, lng: undefined }) : nearMe}>
          {!locating && <LocateFixed className="size-5" />}
          {t('services.nearMe')}
        </Button>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => go({ view: undefined })}
            className={cx('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold', params.view !== 'map' ? 'bg-slate-900 text-white' : 'text-slate-600')}
          >
            <List className="size-4" />
            {t('services.list')}
          </button>
          <button
            type="button"
            onClick={() => go({ view: 'map' })}
            className={cx('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold', params.view === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600')}
          >
            <MapIcon className="size-4" />
            {t('services.map')}
          </button>
        </div>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <button type="button" onClick={() => go({ category: undefined })} className={cx('chip', !params.category && 'chip-active')}>
          {t('common.all')}
        </button>
        {SERVICE_CATEGORIES.map((c) => (
          <button key={c.slug} type="button" onClick={() => go({ category: c.slug })} className={cx('chip', params.category === c.slug && 'chip-active')}>
            <CategoryIcon icon={c.icon} className="size-4" />
            {localize(c.name, lang)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ServicesMap({ businesses }: { businesses: Pick<BusinessDto, 'id' | 'slug' | 'name' | 'lat' | 'lng'>[] }) {
  const points = useMemo(
    () => businesses.map((b) => ({ id: b.id, lat: b.lat, lng: b.lng, title: b.name, href: `/b/${b.slug}` })),
    [businesses],
  );
  return <LazyPointsMap points={points} className="h-[60vh]" />;
}
