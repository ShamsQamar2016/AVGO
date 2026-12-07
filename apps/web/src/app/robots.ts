import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard', '/me', '/admin', '/login', '/ai', '/requests/new'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
