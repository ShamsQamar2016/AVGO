import Constants from 'expo-constants';

/**
 * Where the API lives. Production builds set EXPO_PUBLIC_API_URL (the site's domain: Caddy sends /api and
 * /uploads to the API). In development without it, the API is assumed on the machine that serves the bundle,
 * so Expo Go on a phone in the same Wi-Fi reaches it without any setup.
 */
function devHostOrigin(): string | null {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:4000` : null;
}

export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? devHostOrigin() : null) || 'http://localhost:4000').replace(/\/$/, '');

/** The website, for the parts of the business cabinet the app opens in a browser. */
export const WEB_ORIGIN = (process.env.EXPO_PUBLIC_WEB_URL || (__DEV__ ? API_ORIGIN.replace(/:4000$/, ':3000') : API_ORIGIN)).replace(/\/$/, '');

/** Uploaded images come back as "/uploads/…": the app needs the absolute address. */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith('/') ? API_ORIGIN + url : url;
}
