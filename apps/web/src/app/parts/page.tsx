import { findMake, findPartCategory, findRegion, toQueryString, type ListingQuery } from '@garago/shared';
import { ClipboardList, PackageSearch, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import { ListingCard } from '@/components/cards';
import { Pagination } from '@/components/pagination';
import { PartsFilters, type PartsParams } from '@/components/parts-filters';
import { EmptyState, LinkButton, PageTitle } from '@/components/ui';
import { getServerApi, numParam, param } from '@/lib/server';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const PAGE_SIZE = 24;
const CONDITIONS = new Set(['new', 'used', 'refurbished']);
const SORTS = new Set(['new', 'price_asc', 'price_desc']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Keeps only values the API accepts, so a hand-edited URL never turns into an error page. */
function readParams(sp: Record<string, string | string[] | undefined>): PartsParams & { page: number } {
  const make = findMake(param(sp, 'make'))?.slug;
  const year = numParam(sp, 'year');
  const priceMin = numParam(sp, 'priceMin');
  const priceMax = numParam(sp, 'priceMax');
  const businessId = param(sp, 'businessId');
  return {
    q: param(sp, 'q')?.slice(0, 200),
    category: findPartCategory(param(sp, 'category'))?.slug,
    make,
    model: make ? param(sp, 'model')?.slice(0, 60) : undefined,
    year: year && year >= 1980 && year <= new Date().getFullYear() + 1 ? Math.trunc(year) : undefined,
    condition: CONDITIONS.has(param(sp, 'condition') ?? '') ? param(sp, 'condition') : undefined,
    region: findRegion(param(sp, 'region'))?.slug,
    priceMin: priceMin && priceMin > 0 ? Math.trunc(priceMin) : undefined,
    priceMax: priceMax && priceMax > 0 ? Math.trunc(priceMax) : undefined,
    sort: SORTS.has(param(sp, 'sort') ?? '') && param(sp, 'sort') !== 'new' ? param(sp, 'sort') : undefined,
    businessId: businessId && UUID.test(businessId) ? businessId : undefined,
    page: Math.min(1000, Math.max(1, Math.trunc(numParam(sp, 'page') ?? 1))),
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { t } = await getServerApi();
  const q = param(await searchParams, 'q');
  return { title: q ? `${q} — ${t('parts.title')}` : t('parts.title') };
}

export default async function PartsPage({ searchParams }: Props) {
  const { api, t } = await getServerApi();
  const { page, ...filters } = readParams(await searchParams);
  const result = await api.listings.search({ ...(filters as ListingQuery), page, pageSize: PAGE_SIZE });
  const sellerName = filters.businessId ? result.items[0]?.business.name : undefined;

  const requestHref = `/requests/new?${toQueryString({
    title: filters.q,
    make: filters.make,
    model: filters.model,
    year: filters.year,
    category: filters.category,
    region: filters.region,
  })}`;

  return (
    <div>
      <PageTitle
        title={sellerName ? `${t('common.seller')}: ${sellerName}` : t('parts.title')}
        subtitle={t('parts.found', { count: result.total })}
        action={
          <LinkButton href={requestHref} variant="soft" size="sm">
            <ClipboardList className="size-4" />
            {t('parts.notFoundCta')}
          </LinkButton>
        }
      />
      <PartsFilters params={filters} />
      <div className="mt-5">
        {result.items.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="size-6" />}
            title={t('common.nothingFound')}
            text={t('home.requestText')}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <LinkButton href={requestHref}>{t('home.requestButton')}</LinkButton>
                <LinkButton href="/ai" variant="secondary">
                  <Sparkles className="size-4" />
                  {t('nav.assistant')}
                </LinkButton>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {result.items.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
        <Pagination
          basePath="/parts"
          query={filters as Record<string, string | number | undefined>}
          page={page}
          total={result.total}
          pageSize={PAGE_SIZE}
          labels={{ prev: t('action.back'), next: t('action.next'), page: t('common.page') }}
        />
      </div>
    </div>
  );
}
