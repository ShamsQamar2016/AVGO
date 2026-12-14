'use client';

import { formatPhone, type BusinessDto } from '@avgo/shared';
import { Bell, CalendarCheck, ChevronRight, ClipboardList, LogOut, Pencil, Plus, Send, Shield, ShoppingBag, Store } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal, useFeedback } from '@/components/client-ui';
import { DeleteAccountButton } from '@/components/delete-account';
import { LangChooser } from '@/components/lang-switcher';
import { Alert, Badge, Button, Field, LinkButton, Spinner } from '@/components/ui';
import { VehiclesSection } from '@/components/vehicles';
import { api } from '@/lib/api';
import { RequireAuth, useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useTelegramLink } from '@/lib/telegram-link';
import { useUnread } from '@/lib/unread';

export default function MePage() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}

function Profile() {
  const { t, errorText } = useLang();
  const { user, setUser, login, logout } = useAuth();
  const { toast } = useFeedback();
  const { unread } = useUnread();
  const router = useRouter();
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), []);
  const meta = useLoad(() => api.meta(), []);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [busy, setBusy] = useState(false);
  const telegram = useTelegramLink((auth) => {
    login(auth);
    toast(t('me.telegramLinked'));
  });

  if (!user) return null;

  async function saveName() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      setUser(await api.me.update({ name: name.trim() }));
      setEditing(false);
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const links = [
    { href: '/me/bookings', icon: CalendarCheck, label: t('me.bookings') },
    { href: '/me/orders', icon: ShoppingBag, label: t('me.orders') },
    { href: '/requests', icon: ClipboardList, label: t('me.requests') },
    { href: '/me/notifications', icon: Bell, label: t('me.notifications'), badge: unread },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <section className="card flex items-center gap-4 p-4 sm:p-5">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-xl font-bold text-white">
          {(user.name || user.phone || '?').replace('+998', '').trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-lg font-bold">{user.name || t('common.name')}</p>
            <button
              type="button"
              onClick={() => {
                setName(user.name ?? '');
                setEditing(true);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label={t('action.edit')}
            >
              <Pencil className="size-4" />
            </button>
          </div>
          <p className="text-sm text-slate-500">{user.phone ? formatPhone(user.phone) : '—'}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {user.telegramLinked ? (
              <Badge tone="blue">
                <Send className="size-3" />
                {t('me.telegramLinked')}
              </Badge>
            ) : (
              meta.data?.telegramBot && (
                <button type="button" onClick={() => void telegram.start()} className="text-sm font-semibold text-sky-600 hover:text-sky-700">
                  {telegram.waiting ? <Spinner className="size-4" /> : t('me.linkTelegram')}
                </button>
              )
            )}
            {user.isAdmin && <Badge tone="red">Admin</Badge>}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {links.map(({ href, icon: Icon, label, badge }) => (
          <Link key={href} href={href} className="card relative flex flex-col items-start gap-2 p-4 transition hover:shadow-md">
            <Icon className="size-6 text-brand-600" />
            <span className="text-sm font-semibold">{label}</span>
            {badge ? <span className="absolute right-3 top-3 rounded-full bg-accent-500 px-2 py-0.5 text-xs font-bold text-white">{badge}</span> : null}
          </Link>
        ))}
      </section>

      <section className="card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold">
            <Store className="size-5 text-brand-600" />
            {t('me.myBusinesses')}
          </h2>
          <LinkButton href="/dashboard/new" size="sm" variant="soft">
            <Plus className="size-4" />
            {t('biz.create')}
          </LinkButton>
        </div>
        {businesses.loading && !businesses.data ? (
          <Spinner />
        ) : businesses.data && businesses.data.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {businesses.data.map((b) => (
              <li key={b.id}>
                <Link href={`/dashboard/${b.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand-700">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{b.name}</span>
                    <span className="text-xs text-slate-500">{t('biz.dashboard')}</span>
                  </span>
                  <ChevronRight className="size-5 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">{t('home.forBusinessText')}</p>
        )}
      </section>

      {user.isAdmin && (
        <Link href="/admin" className="card flex items-center justify-between gap-3 p-4 font-semibold hover:text-brand-700">
          <span className="flex items-center gap-2">
            <Shield className="size-5 text-red-500" />
            {t('nav.admin')}
          </span>
          <ChevronRight className="size-5 text-slate-400" />
        </Link>
      )}

      <VehiclesSection />

      <section className="card space-y-3 p-4 sm:p-5">
        <h2 className="font-bold">{t('me.language')}</h2>
        <LangChooser />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            logout();
            router.replace('/');
          }}
        >
          <LogOut className="size-5" />
          {t('action.logout')}
        </Button>
        <DeleteAccountButton businessCount={businesses.data?.length ?? 0} />
      </div>
      <p className="flex justify-center gap-4 text-sm">
        <Link href="/download" className="hide-in-tg text-slate-500 hover:text-slate-800">
          {t('getApp.link')}
        </Link>
        <Link href="/privacy" className="text-slate-500 hover:text-slate-800">
          {t('privacy.title')}
        </Link>
      </p>

      <Modal open={editing} onClose={() => setEditing(false)} title={t('common.name')}>
        <div className="space-y-4">
          <Field label={t('auth.namePrompt')}>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
          </Field>
          {!name.trim() && <Alert tone="yellow">{t('auth.namePrompt')}</Alert>}
          <Button block loading={busy} onClick={() => void saveName()} disabled={!name.trim()}>
            {t('action.save')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
