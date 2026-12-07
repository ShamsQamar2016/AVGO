import { toQueryString } from '@garago/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cx } from './ui';

/** Server-rendered page links that keep the current filters. */
export function Pagination({
  basePath,
  query,
  page,
  total,
  pageSize,
  labels,
}: {
  basePath: string;
  query: Record<string, string | number | undefined>;
  page: number;
  total: number;
  pageSize: number;
  labels: { prev: string; next: string; page: string };
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const qs = toQueryString({ ...query, page: p > 1 ? p : undefined });
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const linkClass = 'inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50';
  return (
    <nav className="mt-6 flex items-center justify-center gap-2" aria-label={labels.page}>
      {page > 1 ? (
        <Link href={href(page - 1)} className={linkClass} rel="prev">
          <ChevronLeft className="size-4" />
          {labels.prev}
        </Link>
      ) : (
        <span className={cx(linkClass, 'pointer-events-none opacity-40')}>
          <ChevronLeft className="size-4" />
          {labels.prev}
        </span>
      )}
      <span className="px-2 text-sm font-medium text-slate-500">
        {page} / {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={linkClass} rel="next">
          {labels.next}
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cx(linkClass, 'pointer-events-none opacity-40')}>
          {labels.next}
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}
