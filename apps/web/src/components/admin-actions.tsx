'use client';

import type { ListingStatus } from '@garago/shared';
import { ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { useFeedback } from './client-ui';
import { Button } from './ui';

/** Moderation controls on a listing page, shown to admins only. */
export function AdminListingActions({ listingId, status }: { listingId: string; status: ListingStatus }) {
  const { user } = useAuth();
  const { t, errorText } = useLang();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!user?.isAdmin) return null;

  const blocked = status === 'blocked';
  async function toggle() {
    if (!blocked && !(await confirm({ title: t('admin.blockListing'), danger: true, confirmText: t('admin.blockListing') }))) return;
    setBusy(true);
    try {
      await api.admin.setListingStatus(listingId, blocked ? 'active' : 'blocked');
      toast(t('common.saved'));
      router.refresh();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-red-200 p-3">
      <Button variant={blocked ? 'secondary' : 'danger'} size="sm" loading={busy} onClick={() => void toggle()}>
        <ShieldAlert className="size-4" />
        {blocked ? t('admin.unblockListing') : t('admin.blockListing')}
      </Button>
    </div>
  );
}
