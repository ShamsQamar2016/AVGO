import type { MetadataRoute } from 'next';
import { publicUrl } from '@/lib/server';

export default function robots(): MetadataRoute.Robots {
  const base = publicUrl();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard', '/me', '/admin', '/login', '/ai', '/requests/new'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
