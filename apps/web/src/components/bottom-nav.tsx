'use client';

import { House, Package, Sparkles, UserRound, Wrench } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useUnread } from '@/lib/unread';
import { isActive } from './header';
import { cx } from './ui';

const ITEMS = [
  { href: '/', key: 'nav.home', icon: House },
  { href: '/services', key: 'nav.services', icon: Wrench },
  { href: '/parts', key: 'nav.partsShort', icon: Package },
  { href: '/ai', key: 'nav.assistantShort', icon: Sparkles },
  { href: '/me', key: 'nav.profile', icon: UserRound },
] as const;

/** Phone navigation (also the main navigation inside Telegram). */
export function BottomNav() {
  const t = useT();
  const pathname = usePathname();
  const { unread } = useUnread();

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {ITEMS.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href) || (href === '/me' && (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')));
          return (
            <Link
              key={href}
              href={href}
              className={cx('relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', active ? 'text-brand-600' : 'text-slate-500')}
            >
              <Icon className={cx('size-[22px]', href === '/ai' && !active && 'text-accent-500')} strokeWidth={active ? 2.4 : 2} aria-hidden />
              <span className="max-w-full truncate px-1">{t(key)}</span>
              {href === '/me' && unread > 0 && <span className="absolute right-[calc(50%-18px)] top-1.5 size-2.5 rounded-full bg-accent-500 ring-2 ring-white" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
