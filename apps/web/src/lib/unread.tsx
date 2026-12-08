'use client';

import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';

interface UnreadContextValue {
  unread: number;
  refresh(): void;
}

const UnreadContext = createContext<UnreadContextValue>({ unread: 0, refresh: () => undefined });

/** Unread notifications, refreshed on navigation and every minute while the tab is visible. */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  // Kept with the account it was counted for, so a different account never sees it.
  const [count, setCount] = useState<{ userId: string; unread: number } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!user) return;
    const userId = user.id;
    let active = true;
    const load = () =>
      api.me
        .notifications({ page: 1 })
        .then((r) => {
          if (active) setCount({ userId, unread: r.unread });
        })
        .catch(() => undefined);
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, pathname, version]);

  const unread = user && count?.userId === user.id ? count.unread : 0;
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ unread, refresh }), [unread, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export function useUnread(): UnreadContextValue {
  return useContext(UnreadContext);
}
