import {
  findMake,
  findModel,
  findPartCategory,
  findRegion,
  findServiceCategory,
  normalizeForSearch,
  parseQuery,
  type ParsedQuery,
} from '@garago/shared';
import { sql, type AnyColumn, type SQL } from 'drizzle-orm';

/**
 * Search works on a precomputed, normalized `search_text` column (see normalizeForSearch):
 * Latin/Cyrillic and common spelling variants collapse to one form, and the query goes through
 * the same normalization, so "колодка", "kolodka" and "kolodkasi" all meet.
 */

const words = (value: string | null | undefined) => (value ? normalizeForSearch(value).split(' ').filter(Boolean) : []);

/* -------------------------------- synonyms -------------------------------- */

/**
 * Part names whose Uzbek, Russian and workshop-slang forms share no common root. The indexed text
 * and the query both map them to one token, so "фильтр масла" finds "Moy filtri".
 * A trailing * matches by prefix; `except` holds look-alike words that mean something else.
 * Changing this list changes indexed text: run `npm run db:reindex` afterwards.
 */
const SYNONYM_GROUPS: Array<{ token: string; words: string[]; except?: string[] }> = [
  { token: 'oil', words: ['moy', 'moyi', 'moyini', 'moyni', 'moyga', 'moydan', 'moyl*', 'масло', 'масла', 'маслом', 'маслу', 'масля*'] },
  { token: 'light', words: ['fara*', 'фары', 'фару', 'фар', 'фонар*', 'chiroq*', "chirog'*"] },
  { token: 'tire', words: ['shina*', 'шины', 'шину', 'шин', 'shinomontaj*', 'покрышк*', 'резина', 'резину', 'rezina*'], except: ['shinam'] },
  { token: 'wheel', words: ["g'ildirak*", 'колесо', 'колеса', 'колес', 'колёса'] },
  { token: 'mirror', words: ['зеркал*', "ko'zgu*"] },
  { token: 'glass', words: ['oyna*', 'стекл*', 'лобов*'] },
  { token: 'belt', words: ['ремень', 'ремня', 'ремни', 'tasma*'] },
  { token: 'pump', words: ['nasos*', 'помп*'] },
  { token: 'door', words: ['eshik*', 'двер*'] },
  { token: 'seat', words: ["o'rindiq*", 'сиденье', 'сиденья', 'сидения', 'кресло', 'кресла'] },
  { token: 'trunk', words: ['багажник*', 'yukxona*'] },
  { token: 'engine', words: ['dvigatel*', 'motor', 'motori', 'motorni', 'мотора', 'мотору'] },
  { token: 'gearbox', words: ['karobka*', 'коробк*', 'кпп', 'акпп'] },
  { token: 'wiper', words: ['дворник*', 'artgich*', 'tozalagich*'] },
  { token: 'coolant', words: ['антифриз*', 'тосол*'] },
  { token: 'muffler', words: ['глушител*', 'glushak*'] },
  { token: 'battery', words: ['аккумулятор*', 'akkum*', 'акб'] },
  { token: 'clutch', words: ['сцеплен*', 'ilashish*'] },
  { token: 'plug', words: ['свеч*', 'sham', 'shami', 'shamlar*'] },
  { token: 'strut', words: ['амортизатор*', 'amort', 'стойк*'] },
  { token: 'gasket', words: ['прокладк*', 'zichlagich*'] },
];

const SYNONYM_RULES = SYNONYM_GROUPS.map((group) => {
  const exact = new Set<string>();
  const prefixes: string[] = [];
  for (const word of group.words) {
    const isPrefix = word.endsWith('*');
    const norm = normalizeForSearch(isPrefix ? word.slice(0, -1) : word);
    if (!norm) continue;
    if (isPrefix) prefixes.push(norm);
    else exact.add(norm);
  }
  // Tokens contain no real word, so a LIKE on them cannot hit ordinary text.
  return { token: `zz${group.token}`, exact, prefixes, except: (group.except ?? []).map((w) => normalizeForSearch(w)) };
});

/** The shared token of a normalized word that names a part in one of its languages, else null. */
export function synonymToken(word: string): string | null {
  for (const rule of SYNONYM_RULES) {
    if (rule.except.some((e) => word.startsWith(e))) continue;
    if (rule.exact.has(word) || rule.prefixes.some((p) => word.startsWith(p))) return rule.token;
  }
  return null;
}

/** Joins normalized words, dropping duplicates, into one search string (plus synonym tokens). */
function build(parts: Array<string | null | undefined>, extra: string[] = []): string {
  const seen = new Set<string>();
  for (const part of parts) for (const w of words(part)) seen.add(w);
  const tokens = new Set<string>();
  for (const w of seen) {
    const token = synonymToken(w);
    if (token) tokens.add(token);
  }
  for (const w of extra) if (w) seen.add(w);
  return [...seen, ...tokens].join(' ');
}

/** OEM numbers are also indexed without separators: "96-471-234" → "96471234". */
function compactCode(code: string | null | undefined): string[] {
  if (!code) return [];
  const compact = code.toLowerCase().replace(/[^a-z0-9]/g, '');
  return compact.length >= 4 ? [compact] : [];
}

export interface ListingSearchSource {
  title: string;
  description: string;
  categorySlug: string;
  brand?: string | null;
  oemNumber?: string | null;
  isUniversal: boolean;
  compat: Array<{ makeSlug: string; modelSlug?: string | null }>;
}

export function listingSearchText(listing: ListingSearchSource): string {
  const category = findPartCategory(listing.categorySlug);
  const carNames: string[] = [];
  for (const c of listing.compat) {
    const make = findMake(c.makeSlug);
    if (make && make.slug !== 'other') carNames.push(make.name, ...make.aliases);
    const model = findModel(c.makeSlug, c.modelSlug);
    if (model) carNames.push(model.name, ...model.aliases);
    else if (c.modelSlug) carNames.push(c.modelSlug.replace(/-/g, ' '));
  }
  return build(
    [
      listing.title,
      listing.brand,
      listing.oemNumber,
      category?.name.uz,
      category?.name.ru,
      ...carNames,
      listing.isUniversal ? 'universal универсальный' : null,
      listing.description.slice(0, 600),
    ],
    compactCode(listing.oemNumber),
  );
}

export interface BusinessSearchSource {
  name: string;
  description?: string | null;
  address: string;
  district?: string | null;
  regionSlug: string;
  sellsParts: boolean;
  providesServices: boolean;
  offerings: Array<{ name: string; categorySlug: string; description?: string | null }>;
}

export function businessSearchText(biz: BusinessSearchSource): string {
  const region = findRegion(biz.regionSlug);
  const serviceWords: string[] = [];
  for (const o of biz.offerings) {
    const category = findServiceCategory(o.categorySlug);
    serviceWords.push(o.name);
    if (o.description) serviceWords.push(o.description.slice(0, 200));
    // A service business that fixes brakes is a good answer to "kolodka", so keywords count here.
    if (category) serviceWords.push(category.name.uz, category.name.ru, ...category.keywords);
  }
  return build([
    biz.name,
    biz.address,
    biz.district,
    region?.name.uz,
    region?.name.ru,
    biz.sellsParts ? "ehtiyot qismlar zapchast запчасти do'kon магазин" : null,
    biz.providesServices ? 'avtoservis автосервис ustaxona' : null,
    ...serviceWords,
    biz.description?.slice(0, 600),
  ]);
}

/* ------------------------------ query side ------------------------------ */

/** Words that carry no meaning for matching ("need", "where", "cheap", ...). */
const STOPWORDS = new Set(
  [
    'kerak', 'kerek', 'qayerda', 'qayerdan', 'qaerda', 'bormi', 'bor', 'yaqin', 'yaqinda', 'yaqinroq', 'atrofda', 'eng',
    'arzon', 'arzonroq', 'yaxshi', 'zor', 'uchun', 'va', 'bilan', 'ham', 'menga', 'mening', 'iltimos', 'qancha', 'necha',
    'narxi', 'narx', 'turadi', 'qaysi', 'qanday', 'kim', 'mashina', 'mashinam', 'mashinaga', 'avto', 'avtomobil',
    'usta', 'ustasi', 'ustalar', 'ustaxona', 'ustahona', 'servis', 'servisi', 'avtoservis', 'kerakli', 'sotib', 'olish',
    'olmoqchiman', 'qildirish', 'qilish', 'qilib', 'beradi', 'beradigan', 'nujen', 'нужен', 'нужна', 'нужно', 'надо',
    'где', 'рядом', 'недорого', 'дешево', 'дёшево', 'хороший', 'лучший', 'для', 'и', 'с', 'в', 'на', 'по', 'машина',
    'машины', 'авто', 'пожалуйста', 'сколько', 'стоит', 'цена', 'какой', 'какая', 'мастер', 'сервис', 'автосервис',
    'купить', 'есть', 'можно', 'мне', 'моя', 'мой', 'the', 'for',
  ].map((w) => normalizeForSearch(w)),
);

const UZ_SUFFIXES = ['larining', 'larini', 'laridan', 'lariga', 'larida', 'lardan', 'larga', 'larda', 'larni', 'lari', 'lar', 'ning', 'dagi', 'dan', 'ni', 'si', 'ga', 'da', 'mi'];

/** Light stemming for substring matching: drops Uzbek suffixes and a final vowel ("kolodkalar" → "kolodk"). */
export function stem(token: string): string {
  let t = token;
  if (/^\d+$/.test(t)) return t;
  for (const suffix of UZ_SUFFIXES) {
    if (t.length - suffix.length >= 4 && t.endsWith(suffix)) {
      t = t.slice(0, -suffix.length);
      break;
    }
  }
  if (t.length >= 5 && /[aeiouy]$/.test(t)) t = t.slice(0, -1);
  return t;
}

/** Meaningful, stemmed search terms of a (normalized) text. */
export function termsOf(normalized: string, exclude: Iterable<string> = []): string[] {
  const skip = new Set(exclude);
  const out: string[] = [];
  for (const w of normalized.split(' ')) {
    if (w.length < 2 || STOPWORDS.has(w) || skip.has(w)) continue;
    const s = synonymToken(w) ?? stem(w);
    if (!out.includes(s)) out.push(s);
    if (out.length >= 8) break;
  }
  return out;
}

export interface QueryPlan {
  parsed: ParsedQuery;
  /** Terms matched against search_text (car names and the year removed). */
  terms: string[];
  /** Words of the recognized car ("nehia", "kobalt"), used as a text fallback for compatibility. */
  carWords: string[];
}

export function planQuery(q: string | undefined | null): QueryPlan | null {
  if (!q || !q.trim()) return null;
  const parsed = parseQuery(q);
  const all = normalizeForSearch(q).split(' ').filter(Boolean);
  const restWords = new Set(parsed.rest.split(' ').filter(Boolean));
  const year = parsed.year ? String(parsed.year) : null;
  const carWords = all.filter((w) => !restWords.has(w) && w !== year && w.length >= 2 && !/^\d+$/.test(w));
  return { parsed, terms: termsOf(parsed.rest), carWords };
}

/** Number of terms found in a normalized text column. */
export function matchCount(column: AnyColumn, terms: string[]): SQL<number> {
  // Terms contain only letters, digits and spaces after normalization, so no LIKE escaping is needed.
  const parts = terms.map((t) => sql`(case when ${column} like ${`%${t}%`} then 1 else 0 end)`);
  return sql<number>`(${sql.join(parts, sql` + `)})`;
}

/** How many of the terms must match: all of one or two, then roughly 60%. */
export function requiredMatches(termCount: number): number {
  return termCount <= 2 ? termCount : Math.ceil(termCount * 0.6);
}

/** All words must appear in the column. */
export function containsAll(column: AnyColumn, list: string[]): SQL {
  return sql.join(
    list.map((w) => sql`${column} like ${`%${w}%`}`),
    sql` and `,
  );
}
