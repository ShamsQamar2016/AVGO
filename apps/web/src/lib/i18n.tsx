'use client';

import { createT, errorMessage, type I18nKey, type Lang, type TParams } from '@garago/shared';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { setApiLang } from './api';
import { LANG_COOKIE } from './constants';

interface LangContextValue {
  lang: Lang;
  /** True once a language was chosen explicitly (the cookie is set). */
  chosen: boolean;
  setLang(lang: Lang): void;
  t(key: I18nKey, params?: TParams): string;
  /** User-facing text for an error thrown by the API client. */
  errorText(error: unknown): string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ initialLang, chosen: initiallyChosen, children }: { initialLang: Lang; chosen: boolean; children: ReactNode }) {
  const router = useRouter();
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [chosen, setChosen] = useState(initiallyChosen);
  // Children's effects run before this provider's, so keep the API client in sync during render.
  setApiLang(lang);

  const setLang = useCallback(
    (next: Lang) => {
      document.cookie = `${LANG_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      setApiLang(next);
      setLangState(next);
      setChosen(true);
      // Server components render with the cookie's language.
      router.refresh();
    },
    [router],
  );

  const value = useMemo<LangContextValue>(() => {
    const t = createT(lang);
    return {
      lang,
      chosen,
      setLang,
      t,
      errorText: (error: unknown) => {
        const e = error as { code?: unknown; params?: TParams } | null;
        return typeof e?.code === 'string' ? errorMessage(lang, e.code, e.params) : t('common.error');
      },
    };
  }, [lang, chosen, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangContextValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('useLang must be used inside LangProvider');
  return value;
}

/** Shorthand for components that only translate. */
export function useT() {
  return useLang().t;
}
