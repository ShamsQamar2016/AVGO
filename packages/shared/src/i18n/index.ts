import { DEFAULT_LANG, isLang, type Lang } from '../constants/localized';
import { latinToCyrillic } from '../utils/translit';
import { ru } from './ru';
import { uz, type Dictionary, type I18nKey } from './uz';

export type { Dictionary, I18nKey };

/**
 * Cyrillic strings that the letter-by-letter transliteration gets wrong.
 * Checked by the translit tests; extend when a new string reads badly.
 */
const CYRILLIC_OVERRIDES: Partial<Dictionary> = {};

function buildCyrillic(): Dictionary {
  const out = {} as Record<I18nKey, string>;
  for (const key of Object.keys(uz) as I18nKey[]) {
    out[key] = CYRILLIC_OVERRIDES[key] ?? latinToCyrillic(uz[key]);
  }
  return out;
}

export const DICTIONARIES: Record<Lang, Dictionary> = {
  uz,
  'uz-Cyrl': buildCyrillic(),
  ru,
};

export type TParams = Record<string, string | number>;

/** Translate a key, replacing {placeholders}. Unknown keys return the key itself. */
export function translate(lang: Lang, key: I18nKey | string, params?: TParams): string {
  const dict = DICTIONARIES[lang] ?? DICTIONARIES[DEFAULT_LANG];
  let text = (dict as Record<string, string>)[key] ?? (uz as Record<string, string>)[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

export function createT(lang: Lang) {
  return (key: I18nKey, params?: TParams) => translate(lang, key, params);
}

/** Picks a supported language from an Accept-Language header or Telegram language_code. */
export function detectLang(input: string | null | undefined): Lang {
  if (!input) return DEFAULT_LANG;
  const value = input.toLowerCase();
  if (isLang(input)) return input;
  if (value.startsWith('uz-cyrl')) return 'uz-Cyrl';
  if (value.startsWith('ru') || value.startsWith('be') || value.startsWith('kk') || value.startsWith('uk')) return 'ru';
  return DEFAULT_LANG;
}

/** Text for an API error code in the user's language. */
export function errorMessage(lang: Lang, code: string | undefined, params?: TParams): string {
  const key = `errors.${code ?? 'INTERNAL'}`;
  const dict = DICTIONARIES[lang] as Record<string, string>;
  return key in dict ? translate(lang, key, params) : translate(lang, 'common.error');
}
