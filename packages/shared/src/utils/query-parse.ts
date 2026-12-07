import { CAR_MAKES } from '../constants/cars';
import { PART_CATEGORIES, SERVICE_CATEGORIES, type Category } from '../constants/categories';
import { normalizeForSearch } from './translit';

/** Structured filters extracted from a free-text query without AI. */
export interface ParsedQuery {
  kind: 'parts' | 'services' | null;
  makeSlug?: string;
  modelSlug?: string;
  year?: number;
  partCategory?: string;
  serviceCategory?: string;
  /** Normalized words left after removing the recognized car and year. */
  rest: string;
}

const SERVICE_HINTS = ['tamir', 'remont', 'ремонт', 'usta', 'master', 'мастер', 'servis', 'сервис', 'almashtir', 'замена', 'zamena', 'qilib', 'qildirish', 'ustahona', 'ustaxona', 'navbat', 'запись'];
const PART_HINTS = ['ehtiyot', 'zapchast', 'запчаст', 'detal', 'деталь', 'qism', 'kerak', 'нужен', 'нужна', 'sotib', 'купить', 'kupit', 'narxi', 'цена', 'original', 'оригинал'];

interface Candidate {
  norm: string;
  short: boolean;
}

function candidates(values: string[]): Candidate[] {
  return values
    .map((v) => normalizeForSearch(v))
    .filter((v) => v.length > 0)
    .map((norm) => ({ norm, short: norm.replace(/ /g, '').length < 4 || /^\d+$/.test(norm) }));
}

const MAKE_INDEX = CAR_MAKES.filter((mk) => mk.slug !== 'other').map((mk) => ({
  make: mk,
  names: candidates([mk.name, mk.slug, ...mk.aliases]),
  models: mk.models.map((md) => ({ model: md, names: candidates([md.name, ...md.aliases]) })),
}));

const containsWord = (padded: string, phrase: string) => padded.includes(` ${phrase} `);

function scoreCategories(tokens: string[], padded: string, cats: readonly Category[]): { slug?: string; score: number } {
  let best: { slug?: string; score: number } = { score: 0 };
  for (const cat of cats) {
    let score = 0;
    for (const kw of cat.keywords) {
      const nk = normalizeForSearch(kw);
      if (!nk) continue;
      if (nk.includes(' ')) {
        if (padded.includes(` ${nk}`)) score += 2;
      } else if (tokens.some((t) => t.startsWith(nk) || (t.length >= 5 && nk.startsWith(t)))) {
        score += 1;
      }
    }
    if (score > best.score) best = { slug: cat.slug, score };
  }
  return best;
}

export function parseQuery(query: string): ParsedQuery {
  const norm = normalizeForSearch(query);
  const padded = ` ${norm} `;
  const removed: string[] = [];
  const result: ParsedQuery = { kind: null, rest: norm };

  const yearMatch = /\b(19[89]\d|20[0-4]\d)\b/.exec(norm);
  if (yearMatch) {
    result.year = Number(yearMatch[1]);
    removed.push(yearMatch[1]!);
  }

  // Make: longest matching name wins.
  let makeHit: (typeof MAKE_INDEX)[number] | undefined;
  let makeLen = 0;
  for (const entry of MAKE_INDEX) {
    for (const c of entry.names) {
      if (containsWord(padded, c.norm) && c.norm.length > makeLen) {
        makeHit = entry;
        makeLen = c.norm.length;
        removed.push(c.norm);
      }
    }
  }

  // Model: search inside the detected make first, then everywhere (list order = popularity).
  const pools = makeHit ? [makeHit] : MAKE_INDEX;
  let modelHit: { makeSlug: string; modelSlug: string; len: number; norm: string } | undefined;
  for (const entry of pools) {
    for (const md of entry.models) {
      for (const c of md.names) {
        if (c.short && !makeHit) continue; // "300", "ES" are only meaningful next to a make
        if (containsWord(padded, c.norm) && (!modelHit || c.norm.length > modelHit.len)) {
          modelHit = { makeSlug: entry.make.slug, modelSlug: md.model.slug, len: c.norm.length, norm: c.norm };
        }
      }
    }
  }
  if (modelHit) {
    result.makeSlug = modelHit.makeSlug;
    result.modelSlug = modelHit.modelSlug;
    removed.push(modelHit.norm);
  } else if (makeHit) {
    result.makeSlug = makeHit.make.slug;
  }

  let rest = padded;
  for (const r of removed.sort((a, b) => b.length - a.length)) rest = rest.split(` ${r} `).join(' ');
  result.rest = rest.replace(/\s+/g, ' ').trim();

  const tokens = result.rest.split(' ').filter(Boolean);
  const restPadded = ` ${result.rest} `;
  const part = scoreCategories(tokens, restPadded, PART_CATEGORIES);
  const service = scoreCategories(tokens, restPadded, SERVICE_CATEGORIES);
  if (part.slug) result.partCategory = part.slug;
  if (service.slug) result.serviceCategory = service.slug;

  const serviceHint = tokens.some((t) => SERVICE_HINTS.some((h) => t.startsWith(normalizeForSearch(h))));
  const partHint = tokens.some((t) => PART_HINTS.some((h) => t.startsWith(normalizeForSearch(h))));
  const serviceScore = service.score + (serviceHint ? 2 : 0);
  const partScore = part.score + (partHint ? 2 : 0);
  if (serviceScore > partScore) result.kind = 'services';
  else if (partScore > serviceScore) result.kind = 'parts';
  return result;
}
