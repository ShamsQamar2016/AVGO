import { createApiClient, createT, detectLang, isLang, type Lang } from '@avgo/shared';
import { cookies, headers } from 'next/headers';
import { apiOrigin } from './api-origin';
import { LANG_COOKIE } from './constants';

/** The API as seen from the Next server (inside Docker: the api service; on Render: its private address). */
export function apiInternalUrl(): string {
  return apiOrigin();
}

/** The site's public origin, e.g. https://avgo.uz (PUBLIC_URL at runtime). */
export function publicUrl(): string {
  return (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

/** Language of the current request: the cookie the user chose, else the browser's Accept-Language. */
export async function getLang(): Promise<Lang> {
  const store = await cookies();
  const fromCookie = store.get(LANG_COOKIE)?.value;
  if (isLang(fromCookie)) return fromCookie;
  return detectLang((await headers()).get('accept-language'));
}

export async function hasLangCookie(): Promise<boolean> {
  return isLang((await cookies()).get(LANG_COOKIE)?.value);
}

/** API client for server components (public data only; the user's token lives in the browser). */
export async function getServerApi() {
  const lang = await getLang();
  const api = createApiClient({
    baseUrl: `${apiInternalUrl()}/api/v1`,
    getLang: () => lang,
    fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
  });
  return { api, lang, t: createT(lang) };
}

type SearchParams = Record<string, string | string[] | undefined>;

/** First value of a query parameter. */
export function param(params: SearchParams, key: string): string | undefined {
  const value = params[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first?.trim() ? first.trim() : undefined;
}

export function numParam(params: SearchParams, key: string): number | undefined {
  const value = param(params, key);
  if (value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}
