import { createT, detectLang, errorMessage, isLang, type I18nKey, type Lang, type TParams } from '@garago/shared';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { session } from './api';
import { KEYS, storage } from './storage';

interface LangContextValue {
  lang: Lang;
  /** The user picked the language (otherwise it follows the phone and the account). */
  chosen: boolean;
  ready: boolean;
  setLang(lang: Lang, options?: { chosen?: boolean }): void;
  t(key: I18nKey, params?: TParams): string;
  errorText(error: unknown): string;
}

const LangContext = createContext<LangContextValue | null>(null);

/** Uzbek in the phone's script, Russian for Russian-speaking phones, Uzbek (Latin) otherwise. */
function deviceLang(): Lang {
  const locale = getLocales()[0];
  if (!locale) return 'uz';
  if (locale.languageCode === 'uz') return locale.languageScriptCode === 'Cyrl' ? 'uz-Cyrl' : 'uz';
  return detectLang(locale.languageTag);
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang);
  const [chosen, setChosen] = useState(false);
  const [ready, setReady] = useState(false);
  // Children's effects run before this provider's, so the API client learns the language during render.
  session.setLang(lang);

  useEffect(() => {
    void storage.get(KEYS.lang).then((saved) => {
      if (isLang(saved)) {
        setLangState(saved);
        setChosen(true);
      }
      setReady(true);
    });
  }, []);

  const setLang = useCallback((next: Lang, options: { chosen?: boolean } = {}) => {
    const userChoice = options.chosen ?? true;
    session.setLang(next);
    setLangState(next);
    if (userChoice) {
      setChosen(true);
      void storage.set(KEYS.lang, next);
    }
  }, []);

  const value = useMemo<LangContextValue>(() => {
    const t = createT(lang);
    return {
      lang,
      chosen,
      ready,
      setLang,
      t,
      errorText: (error: unknown) => {
        const e = error as { code?: unknown; params?: TParams } | null;
        return typeof e?.code === 'string' ? errorMessage(lang, e.code, e.params) : t('common.error');
      },
    };
  }, [lang, chosen, ready, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangContextValue {
  const value = useContext(LangContext);
  if (!value) throw new Error('useLang must be used inside LangProvider');
  return value;
}

export function useT() {
  return useLang().t;
}
