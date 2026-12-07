'use client';

import { ClipboardList, Plus } from 'lucide-react';
import { PagedList } from '@/components/list-states';
import { RequestRow } from '@/components/request-row';
import { LinkButton, PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

/** Intro for visitors; the user's own requests once signed in. */
export default function RequestsPage() {
  const { t } = useLang();
  const { user, ready } = useAuth();
  const list = usePaged((page) => api.me.requests({ page }), [user?.id], !!user);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageTitle
        title={user ? t('me.requests') : t('nav.requests')}
        action={
          <LinkButton href="/requests/new">
            <Plus className="size-5" />
            {t('requests.new')}
          </LinkButton>
        }
      />
      <div className="card flex items-start gap-4 bg-gradient-to-br from-brand-50 to-white p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
          <ClipboardList className="size-6" />
        </span>
        <p className="text-[15px] text-slate-700">{t('requests.intro')}</p>
      </div>
      {ready && user && (
        <PagedList
          loading={list.loading}
          error={list.error}
          count={list.items.length}
          hasMore={list.hasMore}
          onMore={list.loadMore}
          onRetry={list.reload}
          empty={{ icon: <ClipboardList className="size-6" />, title: t('common.empty') }}
        >
          {list.items.map((r) => (
            <RequestRow key={r.id} request={r} />
          ))}
        </PagedList>
      )}
    </div>
  );
}
