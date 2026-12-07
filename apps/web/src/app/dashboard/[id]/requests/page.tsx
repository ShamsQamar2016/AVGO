'use client';

import { ClipboardList } from 'lucide-react';
import { PagedList } from '@/components/list-states';
import { RequestRow } from '@/components/request-row';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

/** Open part requests in the business's region; each opens the offer form. */
export default function RequestFeedPage() {
  const { t } = useLang();
  const { business } = useBusiness();
  const list = usePaged((page) => api.businesses.requestFeed(business.id, { page }), [business.id]);
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">{t('requests.feed')}</h2>
      <PagedList
        loading={list.loading}
        error={list.error}
        count={list.items.length}
        hasMore={list.hasMore}
        onMore={list.loadMore}
        onRetry={list.reload}
        empty={{ icon: <ClipboardList className="size-6" />, title: t('requests.feedEmpty') }}
      >
        {list.items.map((r) => (
          <div key={r.id} className="relative">
            <RequestRow request={r} />
            {r.myOffer && (
              <span className="absolute bottom-3 right-3 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                {t('requests.alreadyOffered')}
              </span>
            )}
          </div>
        ))}
      </PagedList>
    </div>
  );
}
