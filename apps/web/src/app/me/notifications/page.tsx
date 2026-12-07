'use client';

import { formatDateTime, type NotificationDto } from '@garago/shared';
import { BellOff, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { PagedList } from '@/components/list-states';
import { PageTitle, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useUnread } from '@/lib/unread';

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <Notifications />
    </RequireAuth>
  );
}

function Notifications() {
  const { t, lang } = useLang();
  const { refresh } = useUnread();
  const list = usePaged((page) => api.me.notifications({ page }), []);
  const marked = useRef(false);

  // Opening the list marks everything read; the highlight stays until the next visit.
  useEffect(() => {
    if (marked.current || list.loading || list.items.length === 0) return;
    marked.current = true;
    if (list.items.some((n) => !n.readAt)) {
      void api.me
        .markNotificationsRead()
        .then(refresh)
        .catch(() => undefined);
    }
  }, [list.loading, list.items, refresh]);

  const pathOf = (n: NotificationDto) => (typeof n.data.path === 'string' && n.data.path.startsWith('/') ? n.data.path : null);

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('me.notifications')} />
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ icon: <BellOff className="size-6" />, title: t('notif.empty') }}
      >
        <div className="card divide-y divide-slate-100 overflow-hidden">
          {list.items.map((n) => {
            const path = pathOf(n);
            const body = (
              <div className={cx('flex items-start gap-3 p-4', !n.readAt && 'bg-brand-50/60')}>
                <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-accent-500')} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-sm text-slate-600">{n.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt, lang)}</p>
                </div>
                {path && <ChevronRight className="mt-1 size-5 shrink-0 text-slate-400" />}
              </div>
            );
            return path ? (
              <Link key={n.id} href={path} className="block hover:bg-slate-50">
                {body}
              </Link>
            ) : (
              <div key={n.id}>{body}</div>
            );
          })}
        </div>
      </PagedList>
    </div>
  );
}
