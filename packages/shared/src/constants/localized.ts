import { latinToCyrillic } from '../utils/translit';

export const LANGS = ['uz', 'uz-Cyrl', 'ru'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'uz';

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** A name given in Uzbek Latin and Russian; Uzbek Cyrillic is derived unless given. */
export interface Localized {
  uz: string;
  ru: string;
  uzCyrl?: string;
}

export function localize(name: Localized, lang: Lang): string {
  if (lang === 'ru') return name.ru;
  if (lang === 'uz-Cyrl') return name.uzCyrl ?? latinToCyrillic(name.uz);
  return name.uz;
}

export const LANG_LABELS: Record<Lang, string> = {
  uz: "O'zbekcha",
  'uz-Cyrl': 'Ўзбекча',
  ru: 'Русский',
};
