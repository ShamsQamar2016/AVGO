'use client';

import type { ReactNode } from 'react';
import { useLang } from '@/lib/i18n';
import { ErrorNotice } from './client-ui';
import { Button, EmptyState, PageSpinner } from './ui';

/** Loading / error / empty / "show more" around a paged list. */
export function PagedList({
  loading,
  error,
  count,
  hasMore,
  onMore,
  onRetry,
  empty,
  children,
}: {
  loading: boolean;
  error: unknown;
  count: number;
  hasMore: boolean;
  onMore(): void;
  onRetry(): void;
  empty: { icon?: ReactNode; title: string; text?: string; action?: ReactNode };
  children: ReactNode;
}) {
  const { t } = useLang();
  if (error && count === 0) return <ErrorNotice error={error} onRetry={onRetry} />;
  if (loading && count === 0) return <PageSpinner />;
  if (count === 0) return <EmptyState {...empty} />;
  return (
    <div className="space-y-3">
      {children}
      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button variant="secondary" loading={loading} onClick={onMore}>
            {t('action.showMore')}
          </Button>
        </div>
      )}
    </div>
  );
}
