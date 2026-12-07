'use client';

import { useRouter } from 'next/navigation';
import { BusinessForm } from '@/components/business-form';
import { useFeedback } from '@/components/client-ui';
import { PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';

export default function NewBusinessPage() {
  return (
    <RequireAuth>
      <NewBusiness />
    </RequireAuth>
  );
}

function NewBusiness() {
  const { t } = useLang();
  const { toast } = useFeedback();
  const router = useRouter();
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('biz.create')} subtitle={t('biz.createIntro')} />
      <BusinessForm
        submitLabel={t('biz.create')}
        onSubmit={async ({ logoMediaId, ...values }) => {
          const created = await api.businesses.create({ ...values, logoMediaId: logoMediaId ?? undefined });
          toast(t('biz.created'));
          router.replace(`/dashboard/${created.id}`);
        }}
      />
    </div>
  );
}
