'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFeedback } from './client-ui';
import { Button } from './ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { closeMiniApp, isMiniApp } from '@/lib/telegram';

/**
 * Deletes the signed-in account after a confirmation and signs out. Inside Telegram the
 * Mini App closes, since reopening it signs in again (as a new, empty account).
 */
export function DeleteAccountButton({ businessCount = 0, className }: { businessCount?: number; className?: string }) {
  const { t, errorText } = useLang();
  const { logout } = useAuth();
  const { confirm, toast } = useFeedback();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    const text = [t('account.deleteText'), businessCount > 0 ? t('account.deleteBusinesses', { count: businessCount }) : null]
      .filter(Boolean)
      .join(' ');
    if (!(await confirm({ title: t('account.deleteConfirm'), text, danger: true, confirmText: t('account.deleteYes') }))) return;
    setBusy(true);
    try {
      await api.me.delete();
    } catch (err) {
      toast(errorText(err), 'error');
      setBusy(false);
      return;
    }
    logout();
    toast(t('account.deleted'));
    if (isMiniApp()) closeMiniApp();
    else router.replace('/');
  }

  return (
    <Button variant="dangerGhost" className={className} loading={busy} onClick={() => void run()}>
      <Trash2 className="size-5" />
      {t('account.delete')}
    </Button>
  );
}
