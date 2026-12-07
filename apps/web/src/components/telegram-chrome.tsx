'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { isMiniApp, loadTelegramSdk, type TelegramWebApp } from '@/lib/telegram';

const PAGE_BG = '#f8fafc';

/** Inside the Telegram Mini App: signals readiness, matches colors and drives Telegram's back button. */
export function TelegramChrome() {
  const router = useRouter();
  const pathname = usePathname();
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);

  useEffect(() => {
    if (!isMiniApp()) return;
    let active = true;
    void loadTelegramSdk().then((app) => {
      if (!app || !active) return;
      app.ready();
      app.expand();
      if (app.isVersionAtLeast('6.1')) {
        app.setHeaderColor(PAGE_BG);
        app.setBackgroundColor(PAGE_BG);
      }
      setWebApp(app);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!webApp || !webApp.isVersionAtLeast('6.1')) return;
    if (pathname === '/') {
      webApp.BackButton.hide();
      return;
    }
    const goBack = () => {
      if (window.history.length > 1) router.back();
      else router.push('/');
    };
    webApp.BackButton.show();
    webApp.BackButton.onClick(goBack);
    return () => webApp.BackButton.offClick(goBack);
  }, [webApp, pathname, router]);

  return null;
}
