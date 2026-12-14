import type { MetadataRoute } from 'next';
import { publicUrl } from '@/lib/server';

// Built per request: PUBLIC_URL is known when the server runs, not when the site is built.
export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const base = publicUrl();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard', '/me', '/admin', '/login', '/ai', '/requests/new'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
