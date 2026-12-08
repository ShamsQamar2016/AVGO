'use client';

import { toQueryString, type AiSearchResponse } from '@avgo/shared';
import { Loader2, Search, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { cx } from './ui';

/** Turns the structured search into a results URL. */
export function searchUrl(r: AiSearchResponse, original: string): string {
  if (r.kind === 'services') {
    return `/services?${toQueryString({ q: r.serviceCategory ? null : (r.q ?? original), category: r.serviceCategory, region: r.regionSlug })}`;
  }
  const hasFilters = !!(r.partCategory || r.makeSlug || r.modelSlug || r.year || r.condition || r.maxPrice);
  return `/parts?${toQueryString({
    q: r.q ?? (hasFilters ? null : original),
    category: r.partCategory,
    make: r.makeSlug,
    model: r.modelSlug,
    year: r.year,
    condition: r.condition,
    priceMax: r.maxPrice,
    region: r.regionSlug,
  })}`;
}

/** One box for everything: AI (or the rule parser) decides between parts and services and fills the filters. */
export function SmartSearch({ examples = [], className, big = false }: { examples?: string[]; className?: string; big?: boolean }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(text: string) {
    const query = text.trim();
    if (!query || busy) return;
    setBusy(true);
    try {
      router.push(searchUrl(await api.ai.search({ q: query, lang }), query));
    } catch {
      router.push(`/parts?${toQueryString({ q: query })}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
        className={cx('flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg shadow-slate-900/5 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500', big && 'sm:p-2')}
      >
        <Sparkles className="ml-2.5 size-5 shrink-0 text-accent-500" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('home.searchPlaceholder')}
          aria-label={t('action.search')}
          enterKeyHint="search"
          className={cx('min-w-0 flex-1 bg-transparent px-1 py-2 text-[15px] text-slate-900 outline-none placeholder:text-slate-400', big && 'sm:text-base')}
        />
        <button
          type="submit"
          disabled={busy}
          aria-label={t('action.search')}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-4 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-70"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Search className="size-5" />}
          <span className="hidden sm:inline">{t('action.search')}</span>
        </button>
      </form>
      {examples.length > 0 && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setQ(ex);
                void run(ex);
              }}
              className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/25"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
