import { createApiClient } from '@avgo/shared';
import type { MetadataRoute } from 'next';
import { apiInternalUrl, publicUrl } from '@/lib/server';

// Built per request: PUBLIC_URL and the API are there when the server runs, not when the site is built.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicUrl();
  const api = createApiClient({ baseUrl: `${apiInternalUrl()}/api/v1` });
  const [businesses, listings] = await Promise.all([
    api.businesses.list({ sort: 'rating', pageSize: 50 }).catch(() => null),
    api.listings.search({ sort: 'new', pageSize: 50 }).catch(() => null),
  ]);
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/services`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/parts`, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${base}/download`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    ...(businesses?.items ?? []).map((b) => ({ url: `${base}/b/${b.slug}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...(listings?.items ?? []).map((l) => ({ url: `${base}/p/${l.id}`, lastModified: l.updatedAt, changeFrequency: 'weekly' as const, priority: 0.6 })),
  ];
}
