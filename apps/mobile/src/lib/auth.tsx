import type { AuthResponse, UserDto } from '@garago/shared';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, session } from './api';
import { useLang } from './i18n';
import { KEYS, storage } from './storage';

interface AuthContextValue {
  user: UserDto | null;
  ready: boolean;
  login(auth: AuthResponse): void;
  logout(): void;
  setUser(user: UserDto): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const USER_KEY = 'garago_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang, chosen, ready: langReady, setLang } = useLang();
  const [user, setUserState] = useState<UserDto | null>(null);
  const [ready, setReady] = useState(false);
  const langRef = useRef({ lang, chosen });
  langRef.current = { lang, chosen };

  const remember = useCallback((next: UserDto | null) => {
    setUserState(next);
    if (next) void storage.set(USER_KEY, JSON.stringify(next));
    else void storage.remove(USER_KEY);
  }, []);

  // The account keeps the language for Telegram and SMS messages: an explicit choice in the app wins,
  // otherwise the app follows the account.
  const syncLang = useCallback(
    (account: UserDto) => {
      const current = langRef.current;
      if (!current.chosen) {
        if (account.lang !== current.lang) setLang(account.lang, { chosen: false });
      } else if (account.lang !== current.lang) {
        void api.me.update({ lang: current.lang }).catch(() => {});
      }
    },
    [setLang],
  );

  const clear = useCallback(() => {
    session.setToken(null);
    void storage.remove(KEYS.token);
    remember(null);
  }, [remember]);

  useEffect(() => {
    session.setUnauthorizedHandler(clear);
  }, [clear]);

  useEffect(() => {
    if (!langReady) return;
    let active = true;
    void (async () => {
      const token = await storage.get(KEYS.token);
      if (!token) {
        if (active) setReady(true);
        return;
      }
      session.setToken(token);
      // Show the last known account at once; the network confirms it below.
      const cached = await storage.get(USER_KEY);
      if (cached && active) {
        try {
          setUserState(JSON.parse(cached) as UserDto);
        } catch {
          // A broken cache entry is replaced by the fresh account below.
        }
      }
      if (active) setReady(true);
      try {
        const me = await api.me.get();
        if (!active) return;
        remember(me);
        syncLang(me);
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (active && (status === 401 || status === 403)) clear();
        // Offline: keep the cached account and the token; the next request tries again.
      }
    })();
    return () => {
      active = false;
    };
  }, [langReady, clear, remember, syncLang]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      login(auth) {
        session.setToken(auth.token);
        void storage.set(KEYS.token, auth.token);
        remember(auth.user);
        syncLang(auth.user);
      },
      logout: clear,
      setUser: remember,
    }),
    [user, ready, clear, remember, syncLang],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/**
 * Opens the sign-in screen over the current one for a guest; signing in closes it and the user carries on here.
 * Returns false when the user is a guest.
 */
export function useRequireUser() {
  const { user } = useAuth();
  return useCallback(() => {
    if (user) return true;
    router.push('/login');
    return false;
  }, [user]);
}
