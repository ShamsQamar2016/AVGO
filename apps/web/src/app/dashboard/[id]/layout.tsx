'use client';

import { BadgeCheck, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ErrorNotice } from '@/components/client-ui';
import { PageSpinner, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth, useAuth } from '@/lib/auth';
import { BusinessContext } from '@/lib/business';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <Dashboard>{children}</Dashboard>
    </RequireAuth>
  );
}

function Dashboard({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { t } = useLang();
  const { user } = useAuth();
  const pathname = usePathname();
  const { data: business, error, loading, reload, setData } = useLoad(() => api.businesses.get(id), [id]);

  if (loading && !business) return <PageSpinner />;
  if (error || !business) return <ErrorNotice error={error} onRetry={reload} />;
  if (business.ownerId !== user?.id && !user?.isAdmin) return <ErrorNotice error={{ code: 'FORBIDDEN' }} />;

  const base = `/dashboard/${business.id}`;
  const tabs = [
    { href: base, label: t('biz.overview'), show: true },
    { href: `${base}/listings`, label: t('biz.listings'), show: business.sellsParts },
    { href: `${base}/orders`, label: t('biz.orders'), show: business.sellsParts },
    { href: `${base}/requests`, label: t('biz.requests'), show: business.sellsParts },
    { href: `${base}/bookings`, label: t('biz.bookings'), show: business.providesServices },
    { href: `${base}/services`, label: t('biz.services'), show: business.providesServices },
    { href: `${base}/reviews`, label: t('common.reviews'), show: true },
    { href: `${base}/settings`, label: t('biz.settings'), show: true },
  ].filter((tab) => tab.show);

  return (
    <BusinessContext.Provider value={{ business, setBusiness: (b) => setData(b), reload }}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{t('biz.dashboard')}</p>
            <h1 className="flex items-center gap-2 truncate text-2xl font-bold tracking-tight">
              {business.name}
              {business.isVerified && <BadgeCheck className="size-5 shrink-0 text-brand-600" />}
            </h1>
          </div>
          <Link href={`/b/${business.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800">
            {t('biz.publicPage')}
            <ExternalLink className="size-4" />
          </Link>
        </div>
        <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
          {tabs.map((tab) => {
            const active = tab.href === base ? pathname === base : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cx(
                  '-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold transition',
                  active ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <div>{children}</div>
      </div>
    </BusinessContext.Provider>
  );
}
