/**
 * Notifications carry website paths. The app has the same customer screens; the business cabinet
 * (/dashboard/<id>/...) is /seller/<id>/... here, and sections the app does not have open the cabinet home.
 */
export function appPath(webPath: string): string | null {
  if (!webPath.startsWith('/') || webPath.startsWith('//')) return null;
  const path = webPath.split('?')[0]!;
  const dashboard = /^\/dashboard\/([0-9a-f-]{36})(?:\/([a-z-]+))?/.exec(path);
  if (dashboard) {
    const [, id, section] = dashboard;
    return section && ['orders', 'bookings', 'requests', 'listings'].includes(section) ? `/seller/${id}/${section}` : `/seller/${id}`;
  }
  if (/^\/(me\/(bookings|orders|notifications)|requests(\/[0-9a-f-]{36})?|p\/[0-9a-f-]{36}|b\/[a-z0-9-]+)$/.test(path)) return path;
  return null;
}
