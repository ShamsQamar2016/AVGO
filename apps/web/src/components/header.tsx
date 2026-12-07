'use client';

import { Bell, ClipboardList, Package, Sparkles, UserRound, Wrench } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useUnread } from '@/lib/unread';
import { LangSwitcher } from './lang-switcher';
import { Logo } from './logo';
import { buttonClass, cx } from './ui';

export const NAV = [
  { href: '/services', key: 'nav.services', icon: Wrench },
  { href: '/parts', key: 'nav.parts', icon: Package },
  { href: '/requests', key: 'nav.requests', icon: ClipboardList },
  { href: '/ai', key: 'nav.assistant', icon: Sparkles },
] as const;

export function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const t = useT();
  const pathname = usePathname();
  const { user, ready } = useAuth();
  const { unread } = useUnread();

  return (
    <header className="hide-in-tg sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="shrink-0" aria-label="Garago">
          <Logo />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map(({ href, key, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cx(
                'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition',
                isActive(pathname, href) ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t(key)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <LangSwitcher />
          {user && (
            <Link href="/me/notifications" className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label={t('me.notifications')}>
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold leading-4 text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
          )}
          {ready &&
            (user ? (
              <Link href="/me" className={cx(buttonClass({ variant: 'secondary', size: 'sm' }), 'hidden md:inline-flex')}>
                <UserRound className="size-4" />
                <span className="max-w-32 truncate">{user.name || t('nav.profile')}</span>
              </Link>
            ) : (
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClass({ size: 'sm' })}>
                {t('action.login')}
              </Link>
            ))}
        </div>
      </div>
    </header>
  );
}
