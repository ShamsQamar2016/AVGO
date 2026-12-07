'use client';

import type { AuthResponse, UserDto } from '@garago/shared';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PageSpinner } from '@/components/ui';
import { api, setUnauthorizedHandler, tokenStore } from './api';
import { useLang } from './i18n';
import { isMiniApp, telegramInitData } from './telegram';

interface AuthContextValue {
  user: UserDto | null;
  /** False until the stored session (or the Telegram launch data) has been checked. */
  ready: boolean;
  login(auth: AuthResponse): void;
  logout(): void;
  setUser(user: UserDto): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang, chosen, setLang } = useLang();
  const [user, setUserState] = useState<UserDto | null>(null);
  const [ready, setReady] = useState(false);
  const langRef = useRef({ lang, chosen });
  langRef.current = { lang, chosen };

  /** First visit: adopt the profile's language. Otherwise the language picked on this device wins. */
  const syncLang = useCallback(
    (u: UserDto) => {
      const { lang: current, chosen: wasChosen } = langRef.current;
      if (u.lang === current) return;
      if (!wasChosen) setLang(u.lang);
      else void api.me.update({ lang: current }).catch(() => undefined);
    },
    [setLang],
  );

  const login = useCallback(
    (auth: AuthResponse) => {
      tokenStore.set(auth.token);
      setUserState(auth.user);
      syncLang(auth.user);
    },
    [syncLang],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setUserState(null);
  }, []);

  /** Inside Telegram the launch data is a fresh sign-in; elsewhere the stored token is checked. */
  const restore = useCallback(async () => {
    const initData = isMiniApp() ? telegramInitData() : null;
    if (initData) {
      try {
        login(await api.auth.telegramWebApp(initData));
        return;
      } catch {
        // Expired launch data: fall back to the stored token.
      }
    }
    if (!tokenStore.get()) return;
    try {
      const me = await api.me.get();
      setUserState(me);
      syncLang(me);
    } catch (error) {
      if ((error as { status?: number }).status === 401 || (error as { status?: number }).status === 403) tokenStore.clear();
    }
  }, [login, syncLang]);

  useEffect(() => {
    let active = true;
    void restore().finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [restore]);

  // A 401 means the token expired or was revoked; inside Telegram sign in again silently.
  useEffect(() => {
    let reauthing = false;
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setUserState(null);
      if (isMiniApp() && !reauthing) {
        reauthing = true;
        setReady(false);
        void restore().finally(() => {
          reauthing = false;
          setReady(true);
        });
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [restore]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, ready, login, logout, setUser: setUserState }),
    [user, ready, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** Renders children only for a signed-in user; otherwise sends them to /login and back. */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      const next = pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    } else if (admin && !user.isAdmin) {
      router.replace('/');
    }
  }, [ready, user, admin, pathname, router]);

  if (!ready || !user || (admin && !user.isAdmin)) return <PageSpinner />;
  return <>{children}</>;
}
