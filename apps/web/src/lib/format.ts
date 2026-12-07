import { carLabel, type CompatDto } from '@garago/shared';

/** "Chevrolet Cobalt 2013–2023", "Kia K5 2020+". */
export function compatLabel(c: CompatDto): string {
  const years =
    c.yearFrom && c.yearTo
      ? c.yearFrom === c.yearTo
        ? String(c.yearFrom)
        : `${c.yearFrom}–${c.yearTo}`
      : c.yearFrom
        ? `${c.yearFrom}+`
        : c.yearTo
          ? `–${c.yearTo}`
          : '';
  return [carLabel(c.makeSlug, c.modelSlug) || c.makeSlug, years].filter(Boolean).join(' ');
}

/** True for API "not found" errors (to render the 404 page). */
export function isNotFound(error: unknown): boolean {
  const e = error as { status?: number } | null;
  return e?.status === 404 || e?.status === 400;
}

/** "address, district, region", leaving out the parts the address already names. */
export function fullAddress(address: string, extra: Array<string | null | undefined | false>): string {
  const lower = address.toLowerCase();
  const parts = extra.filter((part): part is string => !!part && !lower.includes(part.toLowerCase()));
  return [address, ...parts].join(', ');
}
