'use client';

import { LANGS, type Lang } from '@garago/shared';
import { Globe } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { cx } from './ui';

const SHORT: Record<Lang, string> = { uz: 'UZ', 'uz-Cyrl': 'ЎЗ', ru: 'RU' };
const FULL: Record<Lang, string> = { uz: "O'zbekcha", 'uz-Cyrl': 'Ўзбекча', ru: 'Русский' };

export function useChangeLang() {
  const { setLang } = useLang();
  const { user, setUser } = useAuth();
  return (next: Lang) => {
    setLang(next);
    if (user) {
      void api.me
        .update({ lang: next })
        .then(setUser)
        .catch(() => undefined);
    }
  };
}

/** Compact select for the header. */
export function LangSwitcher({ className }: { className?: string }) {
  const { lang, t } = useLang();
  const change = useChangeLang();
  return (
    <label className={cx('relative inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100', className)}>
      <Globe className="size-4" aria-hidden />
      <span>{SHORT[lang]}</span>
      <select
        aria-label={t('me.language')}
        value={lang}
        onChange={(e) => change(e.target.value as Lang)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {LANGS.map((l) => (
          <option key={l} value={l}>
            {FULL[l]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Large segmented control for the profile page. */
export function LangChooser() {
  const { lang } = useLang();
  const change = useChangeLang();
  return (
    <div className="grid grid-cols-3 gap-2">
      {LANGS.map((l) => (
        <button key={l} type="button" onClick={() => change(l)} className={cx('chip justify-center', l === lang && 'chip-active')}>
          {FULL[l]}
        </button>
      ))}
    </div>
  );
}
