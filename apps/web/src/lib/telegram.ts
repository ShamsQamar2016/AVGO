'use client';

import { TG_INIT_KEY } from './constants';

/** The parts of window.Telegram.WebApp (telegram-web-app.js) that AVGO uses. */
export interface TelegramWebApp {
  initData: string;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  ready(): void;
  expand(): void;
  close(): void;
  isVersionAtLeast(version: string): boolean;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  openLink(url: string): void;
  openTelegramLink(url: string): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
  };
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';

/** True inside the Telegram Mini App (set before hydration by TELEGRAM_BOOT_SCRIPT). */
export function isMiniApp(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.tg === '1';
}

/** Signed launch data for POST /auth/telegram/webapp. */
export function telegramInitData(): string | null {
  if (typeof window === 'undefined') return null;
  const fromSdk = window.Telegram?.WebApp?.initData;
  if (fromSdk) return fromSdk;
  try {
    return window.sessionStorage.getItem(TG_INIT_KEY);
  } catch {
    return null;
  }
}

let sdkPromise: Promise<TelegramWebApp | null> | null = null;

/** Loads telegram-web-app.js once (only inside the Mini App) and resolves with Telegram.WebApp. */
export function loadTelegramSdk(): Promise<TelegramWebApp | null> {
  if (typeof window === 'undefined' || !isMiniApp()) return Promise.resolve(null);
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  sdkPromise ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => {
      sdkPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

/** Opens an external link; inside Telegram, t.me links stay in Telegram and others open in the browser. */
export function openExternal(url: string) {
  const webApp = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
  if (webApp && isMiniApp()) {
    if (/^https:\/\/t\.me\//.test(url)) webApp.openTelegramLink(url);
    else webApp.openLink(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Closes the Mini App (no-op outside Telegram). */
export function closeMiniApp() {
  if (isMiniApp()) window.Telegram?.WebApp?.close();
}

export function haptic(type: 'success' | 'error' | 'warning') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred(type);
  } catch {
    // Older Telegram clients have no haptics.
  }
}
