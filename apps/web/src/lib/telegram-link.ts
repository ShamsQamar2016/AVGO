'use client';

import type { AuthResponse } from '@avgo/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useLatest } from './hooks';
import { isMiniApp, openExternal } from './telegram';

/**
 * Sign in (or, when signed in, link Telegram) through the bot: open t.me/<bot>?start=login_<token>,
 * the user confirms in Telegram, and this page polls for the result.
 */
export function useTelegramLink(onConfirmed: (auth: AuthResponse) => void) {
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const confirmedRef = useLatest(onConfirmed);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setWaiting(false);
  }, []);

  useEffect(() => stop, [stop]);

  /** Call directly from a click handler: the new tab is opened before the first await. */
  const start = useCallback(async () => {
    setError(null);
    // Opening the tab synchronously keeps popup blockers happy; it is pointed at t.me once the link exists.
    const tab = isMiniApp() ? null : window.open('about:blank', '_blank');
    try {
      const link = await api.auth.telegramLinkStart();
      if (tab) tab.location.href = link.url;
      else openExternal(link.url);
      setWaiting(true);
      const expiresAt = new Date(link.expiresAt).getTime();
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(async () => {
        if (Date.now() > expiresAt + 5000) {
          stop();
          setError({ code: 'TELEGRAM_EXPIRED' });
          return;
        }
        try {
          const res = await api.auth.telegramLinkPoll(link.token);
          if (res.status === 'pending') return;
          stop();
          if (res.status === 'confirmed' && res.auth) confirmedRef.current(res.auth);
          else setError({ code: 'TELEGRAM_EXPIRED' });
        } catch {
          // Keep polling through short network blips.
        }
      }, 2000);
    } catch (err) {
      tab?.close();
      setError(err);
    }
  }, [stop, confirmedRef]);

  return { start, stop, waiting, error };
}
