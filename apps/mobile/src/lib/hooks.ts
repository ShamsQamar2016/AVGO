import type { Paginated } from '@avgo/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

interface LoadState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** A reload while data is on screen (for pull-to-refresh). */
  refreshing: boolean;
  reload(): void;
  setData(update: T | ((prev: T | undefined) => T | undefined)): void;
}

/** Query key parts: primitives only, so the key can be compared between renders. */
type KeyPart = string | number | boolean | null | undefined;

/**
 * Loads data on mount and whenever `deps` change; stale responses are ignored. While a new key
 * loads, the previous data stays on screen and `loading` is true.
 */
export function useLoad<T>(load: () => Promise<T>, deps: ReadonlyArray<KeyPart>, enabled = true): LoadState<T> {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([...deps, version]);
  const [data, setData] = useState<T | undefined>(undefined);
  // The key the last answer belongs to: until it matches the current key, a load is under way.
  const [settled, setSettled] = useState<{ key: string; error: unknown } | null>(null);
  const run = useEffectEvent(load);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    run().then(
      (result) => {
        if (!active) return;
        setData(result);
        setSettled({ key, error: null });
      },
      (err: unknown) => {
        if (active) setSettled({ key, error: err });
      },
    );
    return () => {
      active = false;
    };
  }, [key, enabled]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = enabled && settled?.key !== key;
  return {
    data,
    error: settled?.key === key ? settled.error : null,
    loading,
    refreshing: loading && data !== undefined,
    reload,
    setData,
  };
}

interface PagedState<T> {
  items: T[];
  total: number;
  error: unknown;
  loading: boolean;
  /** Page 1 is loading again while the old items are on screen (pull-to-refresh). */
  refreshing: boolean;
  hasMore: boolean;
  /** Safe to call from FlatList.onEndReached: does nothing while loading or at the end. */
  loadMore(): void;
  reload(): void;
  replace(item: T & { id: string }): void;
  remove(id: string): void;
}

/**
 * An endless list over a paginated endpoint.
 * `deps` must be primitives: they form the query key, and a new key starts again at page 1.
 */
export function usePaged<T extends { id: string }>(
  fetchPage: (page: number) => Promise<Paginated<T>>,
  deps: ReadonlyArray<KeyPart>,
  enabled = true,
): PagedState<T> {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([...deps, version]);
  const [cursor, setCursor] = useState({ key, page: 1 });
  const page = cursor.key === key ? cursor.page : 1;
  const request = `${page}:${key}`;
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  // The request the last answer belongs to: until it matches the current one, a page is loading.
  const [settled, setSettled] = useState<{ request: string; error: unknown } | null>(null);
  const run = useEffectEvent(fetchPage);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    run(page).then(
      (result) => {
        if (!active) return;
        setTotal(result.total);
        setItems((prev) => {
          if (page === 1) return result.items;
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...result.items.filter((i) => !seen.has(i.id))];
        });
        setSettled({ request, error: null });
      },
      (err: unknown) => {
        if (active) setSettled({ request, error: err });
      },
    );
    return () => {
      active = false;
    };
  }, [request, page, enabled]);

  const error = settled?.request === request ? settled.error : null;
  const loading = enabled && settled?.request !== request;
  const hasMore = items.length < total;
  return {
    items,
    total,
    error,
    loading,
    refreshing: loading && page === 1 && items.length > 0,
    hasMore,
    loadMore: () => {
      if (!loading && hasMore && !error) setCursor({ key, page: page + 1 });
    },
    reload: () => setVersion((v) => v + 1),
    replace: (item) => setItems((prev) => prev.map((i) => (i.id === item.id ? (item as T) : i))),
    remove: (id) => {
      setItems((prev) => prev.filter((i) => i.id !== id));
      setTotal((t) => Math.max(0, t - 1));
    },
  };
}

/** A ref that always holds the latest value, for callbacks that outlive a render (timers, async work). */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** The current time, refreshed every `everyMs`, for checks like "has the booking started yet". */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** Debounced copy of a value. */
export function useDebounced<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/** Calls `reload` when the screen comes back into view (not on the first focus), so lists see changes made elsewhere. */
export function useReloadOnFocus(reload: () => void) {
  const first = useRef(true);
  const reloadRef = useLatest(reload);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      reloadRef.current();
    }, [reloadRef]),
  );
}
