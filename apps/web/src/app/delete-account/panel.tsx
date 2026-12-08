'use client';

import { formatPhone, type BusinessDto } from '@avgo/shared';
import { DeleteAccountButton } from '@/components/delete-account';
import { LinkButton, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useT } from '@/lib/i18n';

/** Signed in: who you are and the delete button. Signed out: a way to sign in first. */
export function DeleteAccountPanel() {
  const t = useT();
  const { user, ready } = useAuth();
  const businesses = useLoad<BusinessDto[] | null>(() => (user ? api.me.businesses() : Promise.resolve(null)), [user?.id]);

  if (!ready) return <Spinner />;
  if (!user) {
    return (
      <LinkButton href="/login?next=/delete-account" variant="secondary">
        {t('account.deleteSignIn')}
      </LinkButton>
    );
  }
  return (
    <div className="space-y-3 rounded-2xl border border-red-100 bg-red-50/60 p-4">
      <p className="text-[15px] text-slate-700">{t('account.signedInAs', { phone: user.phone ? formatPhone(user.phone) : '—' })}</p>
      <DeleteAccountButton businessCount={businesses.data?.length ?? 0} className="bg-white" />
    </div>
  );
}
