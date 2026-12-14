'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { Logo } from './logo';

export function Footer() {
  const t = useT();
  return (
    <footer className="hide-in-tg mt-12 hidden border-t border-slate-200 bg-white md:block">
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-8 px-6 py-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-slate-500">{t('app.tagline')}</p>
        </div>
        <div className="space-y-2 text-sm">
          <Link className="block text-slate-600 hover:text-brand-700" href="/services">{t('nav.services')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/parts">{t('nav.parts')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/requests/new">{t('home.requestButton')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/ai">{t('nav.assistant')}</Link>
        </div>
        <div className="space-y-2 text-sm">
          <Link className="block font-semibold text-brand-700 hover:text-brand-800" href="/dashboard/new">{t('home.forBusinessButton')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/dashboard">{t('nav.business')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/me">{t('nav.profile')}</Link>
          <Link className="block text-slate-600 hover:text-brand-700" href="/download">{t('getApp.link')}</Link>
        </div>
      </div>
      <div className="flex justify-center gap-4 border-t border-slate-100 py-4 text-xs text-slate-400">
        <span>© {new Date().getFullYear()} AVGO</span>
        <Link className="hover:text-slate-600" href="/privacy">
          {t('privacy.title')}
        </Link>
      </div>
    </footer>
  );
}
