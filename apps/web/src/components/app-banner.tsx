'use client';

import type { AndroidAppDto } from '@avgo/shared';
import { X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { isMiniApp } from '@/lib/telegram';
import { LogoMark } from './logo';
import { buttonClass } from './ui';

const HIDDEN_UNTIL_KEY = 'avgo_app_banner';
const DAY = 86_400_000;

function hiddenUntil(): number {
  try {
    return Number(window.localStorage.getItem(HIDDEN_UNTIL_KEY)) || 0;
  } catch {
    return 0;
  }
}

function hideFor(days: number) {
  try {
    window.localStorage.setItem(HIDDEN_UNTIL_KEY, String(Date.now() + days * DAY));
  } catch {
    // No storage (some private modes): the banner shows again on the next visit.
  }
}

/**
 * Offers the Android app to visitors on Android phones once ANDROID_APP_URL is set. Not inside the Telegram
 * Mini App and not on the download page; after "close" it rests for two weeks, after "download" for a month.
 */
export function AppBanner() {
  const t = useT();
  const pathname = usePathname();
  const [app, setApp] = useState<AndroidAppDto | null>(null);

  useEffect(() => {
    if (!/android/i.test(navigator.userAgent) || isMiniApp() || hiddenUntil() > Date.now()) return;
    let active = true;
    api.meta().then(
      (meta) => active && setApp(meta.androidApp),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  if (!app || pathname === '/download') return null;

  const close = () => {
    hideFor(14);
    setApp(null);
  };
  const downloaded = () => hideFor(30);
  const button = buttonClass({ size: 'sm' });

  return (
    <aside className="hide-in-tg flex items-center gap-3 border-b border-slate-200 bg-white py-2.5 pl-2 pr-4" aria-label={t('getApp.bannerTitle')}>
      <button type="button" onClick={close} aria-label={t('action.close')} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
        <X className="size-4" />
      </button>
      <LogoMark className="size-10 rounded-[11px]" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-bold text-slate-900">{t('getApp.bannerTitle')}</p>
        <p className="line-clamp-2 text-xs text-slate-500">{t('getApp.bannerText')}</p>
      </div>
      {app.store === 'play' ? (
        <a href={app.url} onClick={downloaded} className={button}>
          {t('getApp.bannerButton')}
        </a>
      ) : (
        <Link href="/download" onClick={downloaded} className={button}>
          {t('getApp.bannerButton')}
        </Link>
      )}
    </aside>
  );
}
