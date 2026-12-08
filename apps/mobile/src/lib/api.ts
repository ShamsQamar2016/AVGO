import { createApiClient, DEFAULT_LANG, type Lang } from '@garago/shared';
import { API_ORIGIN } from './config';

// The providers keep these in sync; the client reads them on every request.
let token: string | null = null;
let lang: Lang = DEFAULT_LANG;
let unauthorized: () => void = () => {};

export const session = {
  getToken: () => token,
  setToken(value: string | null) {
    token = value;
  },
  setLang(value: Lang) {
    lang = value;
  },
  setUnauthorizedHandler(handler: () => void) {
    unauthorized = handler;
  },
};

export const api = createApiClient({
  baseUrl: `${API_ORIGIN}/api/v1`,
  getToken: () => token,
  getLang: () => lang,
  onUnauthorized: () => {
    // Only a signed-in session can expire; a guest's 401 means the screen needs a sign-in.
    if (token) unauthorized();
  },
});
