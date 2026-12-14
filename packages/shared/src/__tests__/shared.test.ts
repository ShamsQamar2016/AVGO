import { describe, expect, it } from 'vitest';
import {
  addDays,
  carLabel,
  cyrillicToLatin,
  DICTIONARIES,
  formatPhone,
  formatPrice,
  formatPriceShort,
  isOpenAt,
  latinToCyrillic,
  normalizeForSearch,
  normalizePhone,
  parseQuery,
  tashkentDate,
  tashkentTime,
  tashkentToUtc,
  translate,
  weekdayOf,
  listingCreateSchema,
  listingUpdateSchema,
  businessCreateSchema,
  businessUpdateSchema,
  offeringUpdateSchema,
  DEFAULT_WORKING_HOURS,
} from '../index';

describe('latinToCyrillic', () => {
  it.each([
    ["O'zbekiston", 'Ўзбекистон'],
    ["Qo'shish", 'Қўшиш'],
    ["E'lon qilish", 'Эълон қилиш'],
    ["so'm", 'сўм'],
    ['Navbatga yozilish', 'Навбатга ёзилиш'],
    ['Ehtiyot qismlar', 'Эҳтиёт қисмлар'],
    ['Buyurtma berish', 'Буюртма бериш'],
    ["yo'q", 'йўқ'],
    ["Ma'lumotlar", 'Маълумотлар'],
    ['Shinomontaj', 'Шиномонтаж'],
    ['Konditsioner xizmati', 'Кондиционер хизмати'],
    ['Telefon', 'Телефон'],
    ["G'ijirlayapti", 'Ғижирлаяпти'],
    ['Toshkent shahri', 'Тошкент шаҳри'],
    ["Farg'ona", 'Фарғона'],
    ['Surxondaryo', 'Сурхондарё'],
    ['KPP', 'КПП'],
  ])('%s → %s', (latin, cyrillic) => {
    expect(latinToCyrillic(latin)).toBe(cyrillic);
  });

  it('keeps placeholders, brands and URLs', () => {
    expect(latinToCyrillic("{count} ta e'lon")).toBe('{count} та эълон');
    expect(latinToCyrillic("AVGO'ga kirish")).toBe("AVGO'га кириш");
    expect(latinToCyrillic('Telegram orqali kirish')).toBe('Telegram орқали кириш');
    expect(latinToCyrillic('https://t.me/avgo_bot')).toBe('https://t.me/avgo_bot');
    expect(latinToCyrillic("Google Play'da tez orada")).toBe("Google Play'да тез орада");
    expect(latinToCyrillic('Google orqali')).toBe('Google орқали');
  });
});

describe('cyrillicToLatin / normalizeForSearch', () => {
  it('transliterates Uzbek and Russian Cyrillic', () => {
    expect(cyrillicToLatin('Ўзбекистон')).toBe("O'zbekiston");
    expect(cyrillicToLatin('Шиномонтаж')).toBe('Shinomontaj');
    expect(cyrillicToLatin('ер')).toBe('yer');
  });

  it('makes Latin, Cyrillic and Russian spellings comparable', () => {
    expect(normalizeForSearch('Кобальт')).toBe(normalizeForSearch('Cobalt'));
    expect(normalizeForSearch('Ходовой')).toBe(normalizeForSearch('xodovoy'));
    expect(normalizeForSearch('hodovoy')).toBe(normalizeForSearch('xodovoy'));
    expect(normalizeForSearch("O'zbekiston")).toBe(normalizeForSearch('Oʻzbekiston'));
    expect(normalizeForSearch('Тормоз, колодка!')).toBe('tormoz kolodka');
  });
});

describe('format', () => {
  it('formats prices', () => {
    expect(formatPrice(12500000, 'uz')).toBe("12 500 000 so'm");
    expect(formatPrice(0, 'ru')).toBe('0 сум');
    expect(formatPriceShort(1_250_000)).toBe('1,25 mln');
    expect(formatPriceShort(10_000_000)).toBe('10 mln');
    expect(formatPriceShort(150_000)).toBe('150 ming');
  });

  it('normalizes Uzbek phone numbers', () => {
    expect(normalizePhone('90 123 45 67')).toBe('+998901234567');
    expect(normalizePhone('+998 (90) 123-45-67')).toBe('+998901234567');
    expect(normalizePhone('998901234567')).toBe('+998901234567');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('+998 10 123 45 67')).toBeNull();
    expect(formatPhone('+998901234567')).toBe('+998 90 123 45 67');
  });
});

describe('time (Tashkent, UTC+5)', () => {
  it('converts local time to UTC and back', () => {
    const utc = tashkentToUtc('2026-12-07', '09:30');
    expect(utc.toISOString()).toBe('2026-12-07T04:30:00.000Z');
    expect(tashkentDate(utc)).toBe('2026-12-07');
    expect(tashkentTime(utc)).toBe('09:30');
    // 22:00 UTC is already the next day in Tashkent.
    expect(tashkentDate(new Date('2026-12-07T22:00:00Z'))).toBe('2026-12-08');
  });

  it('computes weekdays and days', () => {
    expect(weekdayOf('2026-12-07')).toBe('mon');
    expect(weekdayOf('2026-12-13')).toBe('sun');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('knows if a business is open', () => {
    expect(isOpenAt(DEFAULT_WORKING_HOURS, tashkentToUtc('2026-12-07', '10:00'))).toBe(true);
    expect(isOpenAt(DEFAULT_WORKING_HOURS, tashkentToUtc('2026-12-07', '19:00'))).toBe(false);
    expect(isOpenAt(DEFAULT_WORKING_HOURS, tashkentToUtc('2026-12-13', '12:00'))).toBe(false);
  });
});

describe('parseQuery', () => {
  it('finds car, year and part category', () => {
    const q = parseQuery('Кобальт 2019 тормоз колодка');
    expect(q.makeSlug).toBe('chevrolet');
    expect(q.modelSlug).toBe('cobalt');
    expect(q.year).toBe(2019);
    expect(q.partCategory).toBe('brakes');
  });

  it('detects services intent', () => {
    const q = parseQuery('shinomontaj yaqin atrofda');
    expect(q.serviceCategory).toBe('tire-service');
    expect(q.kind).toBe('services');
  });

  it('prefers the model inside the detected make', () => {
    const q = parseQuery('Daewoo Nexia fara');
    expect(q.makeSlug).toBe('daewoo');
    expect(q.modelSlug).toBe('nexia');
    expect(q.partCategory).toBe('lighting');
  });

  it('does not treat a bare number as a model', () => {
    const q = parseQuery('kolodka 300 ming');
    expect(q.modelSlug).toBeUndefined();
  });

  it('builds car labels', () => {
    expect(carLabel('chevrolet', 'nexia-3', 2020)).toBe('Chevrolet Nexia 3 2020');
    expect(carLabel('other', 'my-car', null)).toBe('my-car');
  });
});

describe('i18n', () => {
  it('has every key in all languages', () => {
    const keys = Object.keys(DICTIONARIES.uz);
    expect(Object.keys(DICTIONARIES.ru).sort()).toEqual([...keys].sort());
    expect(Object.keys(DICTIONARIES['uz-Cyrl']).sort()).toEqual([...keys].sort());
  });

  it('leaves no stray Latin letters in Cyrillic texts except protected words', () => {
    const allowed = /(AVGO|Telegram|AI|SMS|VIN|OEM|Click|Payme|Google Play|Google|Yandex|Android|iOS|PDF|ID|JPG|PNG|WEBP|HEIC|MB|Start|Cobalt|Nexia|Gentra|Mini App|\{[^}]+\})/g;
    for (const [key, value] of Object.entries(DICTIONARIES['uz-Cyrl'])) {
      const leftover = value.replace(allowed, '').match(/[A-Za-z]/);
      expect(leftover, `${key}: ${value}`).toBeNull();
    }
  });

  it('interpolates params', () => {
    expect(translate('uz', 'parts.found', { count: 5 })).toBe("5 ta e'lon");
    expect(translate('ru', 'common.priceFrom', { price: '100' })).toBe('от 100');
    expect(translate('uz-Cyrl', 'nav.parts')).toBe('Эҳтиёт қисмлар');
  });
});

describe('schemas', () => {
  it('validates a listing and applies defaults', () => {
    const parsed = listingCreateSchema.parse({
      businessId: '7b0e7f5e-4b6a-4c8e-9a43-2a1c5d7f8e90',
      title: 'Tormoz kolodkasi',
      categorySlug: 'brakes',
      condition: 'new',
      price: 250000,
    });
    expect(parsed.stock).toBe(1);
    expect(parsed.status).toBe('active');
    expect(parsed.compat).toEqual([]);
  });

  it('requires at least one business activity and a valid phone', () => {
    const base = {
      name: 'Usta Akmal',
      sellsParts: false,
      providesServices: false,
      phone: '901234567',
      address: 'Chilonzor 5',
      regionSlug: 'toshkent-sh',
      lat: 41.28,
      lng: 69.2,
    };
    expect(businessCreateSchema.safeParse(base).success).toBe(false);
    const ok = businessCreateSchema.parse({ ...base, providesServices: true });
    expect(ok.phone).toBe('+998901234567');
    expect(ok.bays).toBe(1);
    expect(businessCreateSchema.safeParse({ ...base, providesServices: true, phone: '123' }).success).toBe(false);
  });

  it('leaves out keys a partial update does not send', () => {
    expect(businessUpdateSchema.parse({ name: 'Yangi nom' })).toEqual({ name: 'Yangi nom' });
    expect(offeringUpdateSchema.parse({ priceFrom: 50000 })).toEqual({ priceFrom: 50000 });
    expect(listingUpdateSchema.parse({ price: 1 })).toEqual({ price: 1 });
  });

  it('clears optional text with "" or null and keeps it when missing', () => {
    expect(businessUpdateSchema.parse({ description: '', district: null })).toEqual({ description: null, district: null });
    expect(businessUpdateSchema.parse({ description: '  Yangi  ' }).description).toBe('Yangi');
    expect(listingUpdateSchema.parse({ brand: '' }).brand).toBeNull();
    expect('brand' in listingUpdateSchema.parse({})).toBe(false);
  });
});
