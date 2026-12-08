'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n';

/** "By continuing you agree…", with the privacy policy linked. */
export function ConsentNote({ className }: { className?: string }) {
  const t = useT();
  const [before, after = ''] = t('privacy.consent').split('{link}');
  return (
    <p className={className}>
      {before}
      <Link href="/privacy" className="underline underline-offset-2 hover:text-slate-700">
        {t('privacy.consentLink')}
      </Link>
      {after}
    </p>
  );
}
