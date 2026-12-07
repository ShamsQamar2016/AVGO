import { addDays, DEFAULT_WORKING_HOURS, normalizeForSearch, tashkentDate, tashkentToUtc } from '@garago/shared';
import { describe, expect, it } from 'vitest';
import { listingSearchText, planQuery, requiredMatches, stem, synonymToken, termsOf } from '../src/lib/search';
import { daySlots, isBookableDate, isFarEnough, overlapCount } from '../src/lib/slots';

describe('search text and query plans', () => {
  it('stems Uzbek suffixes', () => {
    expect(stem('kolodkalar')).toBe('kolodk');
    expect(stem('amortizatorlari')).toBe('amortizator');
    expect(stem('filtri')).toBe('filtr');
    expect(stem('2019')).toBe('2019');
  });

  it('maps Uzbek, Russian and slang part names to one token', () => {
    expect(synonymToken('moy')).toBe('zzoil');
    expect(synonymToken('maslo')).toBe('zzoil');
    expect(synonymToken('maslyaniy')).toBe('zzoil');
    expect(synonymToken('moyka')).toBeNull();
    expect(synonymToken('maslahat')).toBeNull();
    expect(synonymToken('shinam')).toBeNull();
    expect(synonymToken('shina')).toBe('zztire');
    expect(synonymToken('pokrishki')).toBe('zztire');
    expect(synonymToken('fari')).toBe('zzlight');
    expect(synonymToken('fargona')).toBeNull();
  });

  it('drops filler words and keeps meaning', () => {
    expect(termsOf(normalizeForSearch('Menga arzon kolodka kerak'))).toEqual(['kolodk']);
    expect(termsOf(normalizeForSearch('замена масла'))).toEqual(['zamen', 'zzoil']);
  });

  it('separates the car from the part words', () => {
    const plan = planQuery('Nexia 3 uchun generator 2018')!;
    expect(plan.parsed).toMatchObject({ makeSlug: 'chevrolet', modelSlug: 'nexia-3', year: 2018 });
    expect(plan.terms).toEqual(['generator']);
    // "Nexia" in its normalized spelling; the model number is too short to be a text clue.
    expect(plan.carWords).toEqual(['nehia']);
    expect(planQuery('   ')).toBeNull();
  });

  it('requires all of a few terms and most of many', () => {
    expect([1, 2, 3, 4, 5].map(requiredMatches)).toEqual([1, 2, 2, 3, 3]);
  });

  it('indexes car names, aliases and compact OEM numbers', () => {
    const text = listingSearchText({
      title: 'Moy filtri',
      description: '',
      categorySlug: 'filters',
      oemNumber: '96-879-797',
      isUniversal: false,
      compat: [{ makeSlug: 'chevrolet', modelSlug: 'gentra' }],
    });
    expect(text.split(' ')).toEqual(expect.arrayContaining(['moy', 'filtri', 'gentra', 'jentra', 'shevrole', '96879797', 'zzoil']));
  });
});

describe('booking slots', () => {
  it('builds slots inside working hours', () => {
    const monday = '2026-12-14';
    const slots = daySlots(DEFAULT_WORKING_HOURS, monday, 60);
    expect(slots[0]!.time).toBe('09:00');
    expect(slots.at(-1)!.time).toBe('18:00');
    expect(slots[0]!.startsAt.toISOString()).toBe('2026-12-14T04:00:00.000Z');
    expect(daySlots(DEFAULT_WORKING_HOURS, '2026-12-13', 60)).toEqual([]);
  });

  it('accepts dates from today up to 30 days ahead', () => {
    const today = tashkentDate();
    expect(isBookableDate(today)).toBe(true);
    expect(isBookableDate(addDays(today, 30))).toBe(true);
    expect(isBookableDate(addDays(today, 31))).toBe(false);
    expect(isBookableDate(addDays(today, -1))).toBe(false);
  });

  it('needs half an hour of lead time', () => {
    const now = new Date();
    expect(isFarEnough(new Date(now.getTime() + 20 * 60_000), now)).toBe(false);
    expect(isFarEnough(new Date(now.getTime() + 40 * 60_000), now)).toBe(true);
  });

  it('counts overlapping bookings', () => {
    const day = addDays(tashkentDate(), 2);
    const b = (from: string, to: string) => ({ startsAt: tashkentToUtc(day, from), endsAt: tashkentToUtc(day, to) });
    const existing = [b('10:00', '11:00'), b('10:30', '11:30'), b('12:00', '13:00')];
    expect(overlapCount(existing, tashkentToUtc(day, '10:30'), tashkentToUtc(day, '11:00'))).toBe(2);
    expect(overlapCount(existing, tashkentToUtc(day, '11:30'), tashkentToUtc(day, '12:00'))).toBe(0);
  });
});
