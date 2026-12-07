import { findRegion, findServiceCategory, localize } from '@garago/shared';
import { Store } from 'lucide-react';
import type { Metadata } from 'next';
import { BusinessCard } from '@/components/cards';
import { Pagination } from '@/components/pagination';
import { ServicesFilters, ServicesMap, type ServicesParams } from '@/components/services-filters';
import { EmptyState, LinkButton, PageTitle } from '@/components/ui';
import { getServerApi, numParam, param } from '@/lib/server';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE_SIZE = 20;

function readParams(sp: Record<string, string | string[] | undefined>): ServicesParams & { page: number } {
  const lat = numParam(sp, 'lat');
  const lng = numParam(sp, 'lng');
  const hasPoint = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const sort = param(sp, 'sort');
  return {
    q: param(sp, 'q')?.slice(0, 200),
    category: findServiceCategory(param(sp, 'category'))?.slug,
    region: findRegion(param(sp, 'region'))?.slug,
    sort: sort === 'distance' && hasPoint ? 'distance' : sort === 'new' ? 'new' : undefined,
    lat: hasPoint ? lat : undefined,
    lng: hasPoint ? lng : undefined,
    view: param(sp, 'view') === 'map' ? 'map' : undefined,
    page: Math.min(1000, Math.max(1, Math.trunc(numParam(sp, 'page') ?? 1))),
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { t, lang } = await getServerApi();
  const category = findServiceCategory(param(await searchParams, 'category'));
  return { title: category ? `${localize(category.name, lang)} — ${t('services.title')}` : t('services.title') };
}

export default async function ServicesPage({ searchParams }: Props) {
  const { api, t, lang } = await getServerApi();
  const { page, view, ...filters } = readParams(await searchParams);
  const result = await api.businesses.list({ kind: 'services', ...filters, page, pageSize: view === 'map' ? 50 : PAGE_SIZE });
  const category = findServiceCategory(filters.category);

  return (
    <div>
      <PageTitle
        title={category ? localize(category.name, lang) : t('services.title')}
        subtitle={t('services.found', { count: result.total })}
      />
      <ServicesFilters params={{ ...filters, view }} />
      <div className="mt-5">
        {result.items.length === 0 ? (
          <EmptyState
            icon={<Store className="size-6" />}
            title={t('common.nothingFound')}
            action={
              <LinkButton href="/services" variant="secondary">
                {t('action.reset')}
              </LinkButton>
            }
          />
        ) : view === 'map' ? (
          <ServicesMap businesses={result.items.map(({ id, slug, name, lat, lng }) => ({ id, slug, name, lat, lng }))} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.items.map((b) => (
                <BusinessCard key={b.id} business={b} />
              ))}
            </div>
            <Pagination
              basePath="/services"
              query={filters as Record<string, string | number | undefined>}
              page={page}
              total={result.total}
              pageSize={PAGE_SIZE}
              labels={{ prev: t('action.back'), next: t('action.next'), page: t('common.page') }}
            />
          </>
        )}
      </div>
    </div>
  );
}
