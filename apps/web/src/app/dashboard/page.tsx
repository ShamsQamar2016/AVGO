'use client';

import { BadgeCheck, ChevronRight, Plus, Store } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ErrorNotice } from '@/components/client-ui';
import { EmptyState, LinkButton, PageSpinner, PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function DashboardIndex() {
  return (
    <RequireAuth>
      <MyBusinesses />
    </RequireAuth>
  );
}

function MyBusinesses() {
  const { t } = useLang();
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => api.me.businesses(), []);

  // One business: go straight to its dashboard.
  useEffect(() => {
    if (data?.length === 1) router.replace(`/dashboard/${data[0]!.id}`);
  }, [data, router]);

  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (loading || !data || data.length === 1) return <PageSpinner />;

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle
        title={t('me.myBusinesses')}
        action={
          <LinkButton href="/dashboard/new">
            <Plus className="size-5" />
            {t('biz.create')}
          </LinkButton>
        }
      />
      {data.length === 0 ? (
        <EmptyState
          icon={<Store className="size-6" />}
          title={t('biz.noBusiness')}
          text={t('biz.createIntro')}
          action={<LinkButton href="/dashboard/new">{t('biz.create')}</LinkButton>}
        />
      ) : (
        <div className="card divide-y divide-slate-100">
          {data.map((b) => (
            <Link key={b.id} href={`/dashboard/${b.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-bold">
                  <span className="truncate">{b.name}</span>
                  {b.isVerified && <BadgeCheck className="size-4 shrink-0 text-brand-600" />}
                </span>
                <span className="block truncate text-sm text-slate-500">{b.address}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-slate-400" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
