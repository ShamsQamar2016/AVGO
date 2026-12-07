'use client';

import { BusinessForm } from '@/components/business-form';
import { useFeedback } from '@/components/client-ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useLang } from '@/lib/i18n';

export default function BusinessSettingsPage() {
  const { t } = useLang();
  const { toast } = useFeedback();
  const { business, reload } = useBusiness();
  return (
    <div className="max-w-3xl">
      <BusinessForm
        key={business.id}
        business={business}
        submitLabel={t('action.save')}
        onSubmit={async (values) => {
          await api.businesses.update(business.id, values);
          toast(t('common.saved'));
          reload();
        }}
      />
    </div>
  );
}
