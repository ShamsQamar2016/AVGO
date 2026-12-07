'use client';

import { formatDateTime, formatPhone, type AdminStatsDto, type BusinessDto, type UserDto } from '@garago/shared';
import { BadgeCheck, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { Badge, Button, PageTitle, Spinner, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useDebounced, useLoad, usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

type Tab = 'stats' | 'businesses' | 'users';

export default function AdminPage() {
  return (
    <RequireAuth admin>
      <Admin />
    </RequireAuth>
  );
}

function Admin() {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('stats');
  return (
    <div className="space-y-5">
      <PageTitle title={t('admin.title')} />
      <div className="flex gap-1.5">
        {(['stats', 'businesses', 'users'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={cx('chip', tab === k && 'chip-active')}>
            {t(`admin.${k}`)}
          </button>
        ))}
      </div>
      {tab === 'stats' && <Stats />}
      {tab === 'businesses' && <Businesses />}
      {tab === 'users' && <Users />}
    </div>
  );
}

function Stats() {
  const { t } = useLang();
  const { data } = useLoad<AdminStatsDto>(() => api.admin.stats(), []);
  if (!data) return <Spinner />;
  const tiles: Array<[string, number]> = [
    [t('admin.stat.users'), data.users],
    [t('admin.stat.businesses'), data.businesses],
    [t('admin.stat.pending'), data.pendingVerification],
    [t('admin.stat.listings'), data.activeListings],
    [t('admin.stat.bookings'), data.bookings],
    [t('admin.stat.orders'), data.orders],
    [t('admin.stat.requests'), data.openRequests],
    [t('admin.stat.ai'), data.aiCallsToday],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map(([label, value]) => (
        <div key={label} className="card p-4">
          <p className="text-2xl font-extrabold">{value}</p>
          <p className="text-xs font-medium text-slate-500">{label}</p>
        </div>
      ))}
    </div>
  );
}

function Businesses() {
  const { t } = useLang();
  const [pendingOnly, setPendingOnly] = useState(true);
  const list = usePaged((page) => api.admin.businesses({ verified: pendingOnly ? false : undefined, page }), [pendingOnly]);
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="size-4 accent-brand-600" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
        {t('admin.pendingOnly')}
      </label>
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ title: t('common.empty') }}
      >
        {list.items.map((b) => (
          <BusinessRow key={b.id} business={b} onChange={list.replace} />
        ))}
      </PagedList>
    </div>
  );
}

function BusinessRow({ business, onChange }: { business: BusinessDto; onChange(b: BusinessDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);

  async function patch(input: { isVerified?: boolean; status?: 'active' | 'hidden' | 'blocked' }) {
    setBusy(true);
    try {
      onChange(await api.admin.updateBusiness(business.id, input));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/b/${business.slug}`} className="flex items-center gap-1.5 font-bold hover:text-brand-700">
            {business.name}
            {business.isVerified && <BadgeCheck className="size-4 text-brand-600" />}
          </Link>
          <p className="text-sm text-slate-500">
            {formatPhone(business.phone)} · {business.address}
          </p>
          <p className="text-xs text-slate-400">{formatDateTime(business.createdAt, lang)}</p>
        </div>
        <Badge tone={business.status === 'active' ? 'green' : business.status === 'hidden' ? 'yellow' : 'red'}>{t(`business.status.${business.status}`)}</Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={business.isVerified ? 'secondary' : 'primary'} disabled={busy} onClick={() => void patch({ isVerified: !business.isVerified })}>
          {business.isVerified ? t('admin.unverify') : t('admin.verify')}
        </Button>
        {business.status !== 'active' && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void patch({ status: 'active' })}>
            {t('admin.activate')}
          </Button>
        )}
        {business.status === 'active' && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void patch({ status: 'hidden' })}>
            {t('admin.hide')}
          </Button>
        )}
        {business.status !== 'blocked' && (
          <Button size="sm" variant="dangerGhost" disabled={busy} onClick={() => void patch({ status: 'blocked' })}>
            {t('admin.block')}
          </Button>
        )}
      </div>
    </div>
  );
}

function Users() {
  const { t } = useLang();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim(), 350);
  const list = usePaged((page) => api.admin.users({ q: query || undefined, page }), [query]);
  return (
    <div className="space-y-3">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
        <input className="field pl-11" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchUsers')} />
      </div>
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ title: t('common.nothingFound') }}
      >
        <div className="card divide-y divide-slate-100">
          {list.items.map((u) => (
            <UserRow key={u.id} user={u} onChange={list.replace} />
          ))}
        </div>
      </PagedList>
    </div>
  );
}

function UserRow({ user, onChange }: { user: UserDto & { isBlocked: boolean }; onChange(u: UserDto & { isBlocked: boolean }): void }) {
  const { t, lang, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!user.isBlocked && !(await confirm({ title: `${t('admin.block')}: ${user.name ?? formatPhone(user.phone)}?`, danger: true, confirmText: t('admin.block') }))) return;
    setBusy(true);
    try {
      const updated = await api.admin.setUserBlocked(user.id, !user.isBlocked);
      onChange({ ...user, ...updated, isBlocked: !user.isBlocked });
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {user.name || '—'}
          {user.isAdmin && <Badge tone="red">Admin</Badge>}
          {user.telegramLinked && <Badge tone="blue">Telegram</Badge>}
          {user.isBlocked && <Badge tone="red">{t('admin.blocked')}</Badge>}
        </p>
        <p className="text-sm text-slate-500">
          {user.phone ? formatPhone(user.phone) : '—'} · {formatDateTime(user.createdAt, lang)}
        </p>
      </div>
      {!user.isAdmin && (
        <Button size="sm" variant={user.isBlocked ? 'secondary' : 'dangerGhost'} loading={busy} onClick={() => void toggle()}>
          {user.isBlocked ? t('admin.unblock') : t('admin.block')}
        </Button>
      )}
    </div>
  );
}
