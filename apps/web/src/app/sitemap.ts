import { createApiClient } from '@garago/shared';
import type { MetadataRoute } from 'next';
import { apiInternalUrl } from '@/lib/server';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const api = createApiClient({ baseUrl: `${apiInternalUrl()}/api/v1` });
  const [businesses, listings] = await Promise.all([
    api.businesses.list({ sort: 'rating', pageSize: 50 }).catch(() => null),
    api.listings.search({ sort: 'new', pageSize: 50 }).catch(() => null),
  ]);
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/services`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/parts`, changeFrequency: 'hourly', priority: 0.9 },
    ...(businesses?.items ?? []).map((b) => ({ url: `${base}/b/${b.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...(listings?.items ?? []).map((l) => ({ url: `${base}/p/${l.id}`, lastModified: l.updatedAt, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
