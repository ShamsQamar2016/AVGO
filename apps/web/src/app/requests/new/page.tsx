import { findMake, findPartCategory, findRegion } from '@garago/shared';
import type { Metadata } from 'next';
import { RequestForm } from '@/components/request-form';
import { getServerApi, numParam, param } from '@/lib/server';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerApi();
  return { title: t('requests.new') };
}

export default async function NewRequestPage({ searchParams }: Props) {
  const sp = await searchParams;
  const make = findMake(param(sp, 'make'))?.slug ?? null;
  return (
    <RequestForm
      initial={{
        title: param(sp, 'title')?.slice(0, 120) ?? '',
        makeSlug: make,
        modelSlug: make ? (param(sp, 'model') ?? null) : null,
        year: numParam(sp, 'year') ?? null,
        categorySlug: findPartCategory(param(sp, 'category'))?.slug ?? null,
        regionSlug: findRegion(param(sp, 'region'))?.slug ?? null,
      }}
    />
  );
}
