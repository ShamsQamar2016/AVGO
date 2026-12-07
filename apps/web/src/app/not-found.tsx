import { SearchX } from 'lucide-react';
import { EmptyState, LinkButton } from '@/components/ui';
import { getServerApi } from '@/lib/server';

export default async function NotFound() {
  const { t } = await getServerApi();
  return (
    <div className="py-10">
      <EmptyState
        icon={<SearchX className="size-6" />}
        title={t('common.notFound')}
        action={
          <LinkButton href="/" variant="secondary">
            {t('nav.home')}
          </LinkButton>
        }
      />
    </div>
  );
}
