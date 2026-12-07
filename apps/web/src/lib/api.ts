'use client';

import { createApiClient, DEFAULT_LANG, type Lang } from '@garago/shared';
import { TOKEN_KEY } from './constants';

let currentLang: Lang = DEFAULT_LANG;
let unauthorizedHandler: (() => void) | null = null;

export function setApiLang(lang: Lang) {
  currentLang = lang;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

/** Fallback when localStorage is unavailable (some private browsing modes). */
let memoryToken: string | null = null;

/** The session token lives in localStorage. */
export const tokenStore = {
  get(): string | null {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      window.localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Without storage the session lasts until the tab closes.
    }
    memoryToken = token;
  },
  clear() {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
    memoryToken = null;
  },
};


/** Browser API client: same-origin /api/v1 (proxied to the API by Next or the reverse proxy). */
export const api = createApiClient({
  baseUrl: '/api/v1',
  getToken: () => tokenStore.get() ?? memoryToken,
  getLang: () => currentLang,
  onUnauthorized: () => unauthorizedHandler?.(),
});
