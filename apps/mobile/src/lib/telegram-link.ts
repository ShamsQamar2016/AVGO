import type { AuthResponse } from '@avgo/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { api } from './api';
import { useLatest } from './hooks';

/**
 * Sign in (or, when signed in, link Telegram) through the bot: open t.me/<bot>?start=login_<token> in Telegram,
 * the user confirms there, and the app polls for the result — at once when the user switches back.
 */
export function useTelegramLink(onConfirmed: (auth: AuthResponse) => void) {
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const poll = useRef<(() => Promise<void>) | null>(null);
  const confirmed = useLatest(onConfirmed);

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    poll.current = null;
    setWaiting(false);
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void poll.current?.();
    });
    return () => sub.remove();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      const link = await api.auth.telegramLinkStart();
      const expiresAt = new Date(link.expiresAt).getTime();
      let finished = false;
      const check = async () => {
        if (finished) return;
        if (Date.now() > expiresAt + 5000) {
          finished = true;
          stop();
          setError({ code: 'TELEGRAM_EXPIRED' });
          return;
        }
        try {
          const res = await api.auth.telegramLinkPoll(link.token);
          if (res.status === 'pending' || finished) return;
          finished = true;
          stop();
          if (res.status === 'confirmed' && res.auth) confirmed.current(res.auth);
          else setError({ code: 'TELEGRAM_EXPIRED' });
        } catch {
          // Keep polling through short network blips.
        }
      };
      poll.current = check;
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => void check(), 2000);
      setWaiting(true);
      await Linking.openURL(link.url);
    } catch (err) {
      stop();
      setError(err);
    }
  }, [stop, confirmed]);

  return { start, stop, waiting, error };
}
