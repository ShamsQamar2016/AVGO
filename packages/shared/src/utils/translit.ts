/**
 * Uzbek Latin <-> Cyrillic transliteration and script-independent search normalization.
 *
 * Users in Uzbekistan write in Uzbek Latin, Uzbek Cyrillic and Russian, often mixing them
 * ("Кобальт", "Cobalt", "kobalt"). Search must find the same listing for all of them, so both
 * the stored text and the query go through `normalizeForSearch`.
 */

/** Every apostrophe variant used for oʻ / gʻ and the tutuq belgisi. */
const APOSTROPHES = "'’‘ʻʼ`´";
const APOSTROPHE_RE = /['’‘ʻʼ`´]/g;

const isApostrophe = (ch: string | undefined): boolean => !!ch && APOSTROPHES.includes(ch);
const isLetter = (ch: string | undefined): boolean => !!ch && /\p{L}/u.test(ch);
const LATIN_VOWELS = 'aeiouAEIOU';

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
  ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h',
};
const CYR_VOWELS = 'аеёиоуэюяўыАЕЁИОУЭЮЯЎЫ';

/** Cyrillic (Uzbek or Russian) to Uzbek Latin. Non-Cyrillic characters pass through. */
export function cyrillicToLatin(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    const lower = ch.toLowerCase();
    let mapped = CYR_TO_LAT[lower];
    if (mapped === undefined) {
      out += ch;
      continue;
    }
    // "е" at the start of a word or after a vowel/ъ/ь is pronounced "ye".
    if (lower === 'е') {
      const prev = input[i - 1];
      if (!prev || !isLetter(prev) || CYR_VOWELS.includes(prev) || 'ъьЪЬ'.includes(prev)) mapped = 'ye';
    }
    if (ch !== lower && mapped.length > 0) {
      const next = input[i + 1];
      const nextIsUpper = !!next && next !== next.toLowerCase();
      mapped = nextIsUpper ? mapped.toUpperCase() : mapped[0]!.toUpperCase() + mapped.slice(1);
    }
    out += mapped;
  }
  return out;
}

const LAT_TO_CYR: Record<string, string> = {
  a: 'а', b: 'б', c: 'с', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к',
  l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в',
  w: 'в', x: 'х', y: 'й', z: 'з',
};

/** Words that must stay in Latin script inside Cyrillic UI text. */
const PROTECTED_WORDS = [
  'AVGO', 'Telegram', 'AI', 'SMS', 'VIN', 'OEM', 'Click', 'Payme', 'Uzum', 'Google', 'Yandex',
  'Android', 'iOS', 'App Store', 'Google Play', 'PDF', 'ID', 'JPG', 'PNG', 'WEBP', 'HEIC', 'MB',
  'Start', 'Mini App', 'Cobalt', 'Nexia', 'Gentra', 'Spark', 'Malibu', 'Damas',
  'Anthropic', 'Claude', 'Eskiz', 'OpenStreetMap', 'Render', 'IP', 'HTTPS',
];
const PROTECTED_RE = new RegExp(
  // Longest first: "Google Play" must win over "Google".
  `(\\{[^}]+\\}|https?:\\/\\/\\S+|@[A-Za-z0-9_]+|\\b(?:${[...PROTECTED_WORDS]
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/\s/g, '\\s'))
    .join('|')})\\b)`,
  'g',
);

/**
 * Loanword stems whose Cyrillic spelling cannot be derived letter by letter
 * (mostly "ts" → "ц"). Matched at the start of a word.
 */
const STEM_EXCEPTIONS: ReadonlyArray<readonly [string, string]> = [
  ['konditsioner', 'кондиционер'],
  ['tsilindr', 'цилиндр'],
  ['stantsiya', 'станция'],
  ['operatsiya', 'операция'],
  ['funktsiya', 'функция'],
  ['pozitsiya', 'позиция'],
  ['moderatsiya', 'модерация'],
  ['registratsiya', 'регистрация'],
  ['integratsiya', 'интеграция'],
  ['navigatsiya', 'навигация'],
  ['lokatsiya', 'локация'],
  ['aksiya', 'акция'],
  ['detailing', 'детейлинг'],
  ['litsenziya', 'лицензия'],
];

function translitLatinChunk(text: string): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    const lower = ch.toLowerCase();
    const isUpper = ch !== lower;
    const next = text[i + 1];
    const nextLower = next?.toLowerCase();
    const prev = text[i - 1];
    const emit = (cyr: string, consumed: number) => {
      out += isUpper ? cyr[0]!.toUpperCase() + cyr.slice(1) : cyr;
      i += consumed;
    };

    if (!isLetter(prev)) {
      const rest = text.slice(i, i + 16).toLowerCase();
      const stem = STEM_EXCEPTIONS.find(([lat]) => rest.startsWith(lat));
      if (stem) {
        emit(stem[1], stem[0].length);
        continue;
      }
    }

    if ((lower === 'o' || lower === 'g') && isApostrophe(next)) {
      emit(lower === 'o' ? 'ў' : 'ғ', 2);
      continue;
    }
    if (lower === 's' && nextLower === 'h') {
      emit('ш', 2);
      continue;
    }
    if (lower === 'c' && nextLower === 'h') {
      emit('ч', 2);
      continue;
    }
    if (lower === 'y') {
      if (nextLower === 'a') { emit('я', 2); continue; }
      if (nextLower === 'u') { emit('ю', 2); continue; }
      if (nextLower === 'e') { emit('е', 2); continue; }
      if (nextLower === 'o' && !isApostrophe(text[i + 2])) { emit('ё', 2); continue; }
      emit('й', 1);
      continue;
    }
    if (lower === 'e') {
      const atWordStart = !isLetter(prev);
      const afterVowel = !!prev && LATIN_VOWELS.includes(prev);
      emit(atWordStart || afterVowel ? 'э' : 'е', 1);
      continue;
    }
    if (isApostrophe(ch)) {
      // Tutuq belgisi between letters ("ma'lumot") becomes ъ; quotes stay quotes.
      if (isLetter(prev) && isLetter(next)) {
        out += 'ъ';
      } else {
        out += ch;
      }
      i += 1;
      continue;
    }
    const mapped = LAT_TO_CYR[lower];
    if (mapped) {
      emit(mapped, 1);
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Uzbek Latin to Uzbek Cyrillic. `{placeholders}`, URLs, @usernames and brand names are kept.
 */
export function latinToCyrillic(input: string): string {
  return input
    .split(PROTECTED_RE)
    .map((part, idx) => (idx % 2 === 1 ? part : translitLatinChunk(part)))
    .join('');
}

/**
 * Script- and spelling-independent form used for search indexing and matching:
 * lowercase Latin, no apostrophes, x→h, ts→s, c→k (but ch kept), ye→e, w→v, punctuation → space.
 */
export function normalizeForSearch(input: string): string {
  let s = cyrillicToLatin(input.toLowerCase()).toLowerCase();
  s = s.replace(APOSTROPHE_RE, '');
  s = s.replace(/c(?!h)/g, 'k');
  s = s.replace(/x/g, 'h').replace(/ts/g, 's').replace(/ye/g, 'e').replace(/w/g, 'v');
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/** Splits a query into normalized tokens (min. 2 chars, max. 8 tokens). */
export function searchTokens(query: string): string[] {
  return normalizeForSearch(query)
    .split(' ')
    .filter((t) => t.length >= 2)
    .slice(0, 8);
}
