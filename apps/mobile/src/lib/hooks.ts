import type { Paginated } from '@garago/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

interface LoadState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** A reload while data is on screen (for pull-to-refresh). */
  refreshing: boolean;
  reload(): void;
  setData(update: T | ((prev: T | undefined) => T | undefined)): void;
}

/** Loads data on mount and whenever `deps` change; stale responses are ignored. */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList, enabled = true): LoadState<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(enabled);
  const [version, setVersion] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    loadRef
      .current()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading, refreshing: loading && data !== undefined, reload, setData };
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
  deps: ReadonlyArray<string | number | boolean | null | undefined>,
  enabled = true,
): PagedState<T> {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify([...deps, version]);
  const [cursor, setCursor] = useState({ key, page: 1 });
  const page = cursor.key === key ? cursor.page : 1;
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(enabled);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchRef
      .current(page)
      .then((result) => {
        if (!active) return;
        setTotal(result.total);
        setItems((prev) => {
          if (page === 1) return result.items;
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...result.items.filter((i) => !seen.has(i.id))];
        });
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [key, page, enabled]);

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
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      reloadRef.current();
    }, []),
  );
}
