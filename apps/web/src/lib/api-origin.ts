/**
 * Where the website's server reaches the API: API_INTERNAL_URL, e.g. http://api:4000 inside Docker Compose.
 * Render gives a service's private address as host:port without a scheme, so http:// is added when missing.
 * Used by next.config.ts (the /api rewrites, fixed at build time) and by server components at runtime.
 */
export function apiOrigin(raw: string | undefined = process.env.API_INTERNAL_URL): string {
  const value = (raw ?? '').trim() || 'http://localhost:4000';
  return (/^https?:\/\//i.test(value) ? value : `http://${value}`).replace(/\/+$/, '');
}
