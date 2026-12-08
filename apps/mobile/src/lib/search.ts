import type { AiSearchResponse, Condition } from '@garago/shared';

/** Filters of the parts tab; they live in the route params so a search from anywhere can set them. */
export interface PartsFilters {
  q: string | null;
  category: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  condition: Condition | null;
  priceMin: number | null;
  priceMax: number | null;
  region: string | null;
  /** One shop's parts (the "all parts" link on a shop page). */
  businessId: string | null;
  sort: 'new' | 'price_asc' | 'price_desc';
}

export interface ServicesFilters {
  q: string | null;
  category: string | null;
  region: string | null;
  sort: 'rating' | 'distance';
  lat: number | null;
  lng: number | null;
}

type Params = Record<string, string | string[] | undefined>;

const str = (v: string | string[] | undefined) => {
  const value = Array.isArray(v) ? v[0] : v;
  return value ? value : null;
};
const num = (v: string | string[] | undefined) => {
  const value = Number(str(v));
  return Number.isFinite(value) && value > 0 ? value : null;
};
const coord = (v: string | string[] | undefined) => {
  const raw = str(v);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? value : null;
};

export function parsePartsParams(p: Params): PartsFilters {
  const condition = str(p.condition);
  const sort = str(p.sort);
  return {
    q: str(p.q),
    category: str(p.category),
    make: str(p.make),
    model: str(p.model),
    year: num(p.year),
    condition: condition === 'new' || condition === 'used' || condition === 'refurbished' ? condition : null,
    priceMin: num(p.priceMin),
    priceMax: num(p.priceMax),
    region: str(p.region),
    businessId: str(p.businessId),
    sort: sort === 'price_asc' || sort === 'price_desc' ? sort : 'new',
  };
}

export function parseServicesParams(p: Params): ServicesFilters {
  const lat = coord(p.lat);
  const lng = coord(p.lng);
  const near = lat !== null && lng !== null;
  return {
    q: str(p.q),
    category: str(p.category),
    region: str(p.region),
    sort: near && str(p.sort) === 'distance' ? 'distance' : 'rating',
    lat: near ? lat : null,
    lng: near ? lng : null,
  };
}

/** Route params from filters: empty values are left out ("new" and "rating" are the defaults). */
export function toParams(filters: Partial<PartsFilters> | Partial<ServicesFilters>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '') continue;
    if ((key === 'sort' && value === 'new') || (key === 'sort' && value === 'rating')) continue;
    out[key] = String(value);
  }
  return out;
}

/** Where a smart search goes: the website's searchUrl, as a route. */
export function searchTarget(r: AiSearchResponse, original: string): { pathname: '/parts' | '/services'; params: Record<string, string> } {
  if (r.kind === 'services') {
    return {
      pathname: '/services',
      params: toParams({ q: r.serviceCategory ? null : (r.q ?? original), category: r.serviceCategory, region: r.regionSlug }),
    };
  }
  const hasFilters = !!(r.partCategory || r.makeSlug || r.modelSlug || r.year || r.condition || r.maxPrice);
  return {
    pathname: '/parts',
    params: toParams({
      q: r.q ?? (hasFilters ? null : original),
      category: r.partCategory,
      make: r.makeSlug,
      model: r.modelSlug,
      year: r.year,
      condition: r.condition,
      priceMax: r.maxPrice,
      region: r.regionSlug,
    }),
  };
}

/**
 * A change for router.setParams: cleared values (and the default sort) become undefined, which removes them,
 * since setParams merges into the current params.
 */
export function paramPatch(patch: Partial<PartsFilters> | Partial<ServicesFilters>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(patch)) {
    const isDefault = key === 'sort' && (value === 'new' || value === 'rating');
    out[key] = value === null || value === undefined || value === '' || isDefault ? undefined : String(value);
  }
  return out;
}
