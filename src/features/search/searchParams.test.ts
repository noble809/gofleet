import { describe, expect, it } from 'vitest';
import { defaultDates, parseSearch, searchPeriod, timeSlots, toSearchParams } from './searchParams';

describe('parseSearch', () => {
  it('reads a full search', () => {
    const state = parseSearch(
      new URLSearchParams('mode=delivery&branch=london-kings-cross&from=2026-12-11T10:00&to=2026-12-15T10:00&category=suv&seats=5&transmission=manual&maxPrice=15000&sort=priceDesc'),
    );
    expect(state).toEqual({
      mode: 'delivery',
      branch: 'london-kings-cross',
      from: '2026-12-11T10:00',
      to: '2026-12-15T10:00',
      category: 'suv',
      seats: 5,
      transmission: 'manual',
      maxPrice: 15000,
      sort: 'priceDesc',
    });
  });

  it('drops anything malformed instead of trusting it', () => {
    const state = parseSearch(
      new URLSearchParams('mode=teleport&branch=<script>&from=yesterday&to=2026-12-15T10:00&category=tank&seats=3&transmission=cvt&maxPrice=-5&sort=random'),
    );
    expect(state).toEqual({ mode: 'branch', sort: 'priceAsc' });
  });

  it('ignores dates in the wrong order', () => {
    const state = parseSearch(new URLSearchParams('from=2026-12-15T10:00&to=2026-12-11T10:00'));
    expect(state.from).toBeUndefined();
    expect(state.to).toBeUndefined();
  });

  it('round-trips through toSearchParams', () => {
    const qs = 'mode=delivery&branch=paris-cdg&from=2026-12-11T10%3A00&to=2026-12-15T10%3A00&category=van&seats=7';
    expect(toSearchParams(parseSearch(new URLSearchParams(qs))).toString()).toBe(qs);
  });
});

describe('search helpers', () => {
  it('converts the search to a UTC period in the market time zone', () => {
    const period = searchPeriod(parseSearch(new URLSearchParams('from=2026-12-11T10:00&to=2026-12-15T10:00')), 'Europe/Paris');
    expect(period?.from.toISOString()).toBe('2026-12-11T09:00:00.000Z');
    expect(period?.to.toISOString()).toBe('2026-12-15T09:00:00.000Z');
  });

  it('pre-fills tomorrow 10:00 for three days', () => {
    expect(defaultDates('Europe/London', new Date('2026-11-23T20:00:00Z'))).toEqual({
      from: '2026-11-24T10:00',
      to: '2026-11-27T10:00',
    });
  });

  it('offers half-hour slots within opening hours', () => {
    const slots = timeSlots('07:00', '22:00');
    expect(slots[0]).toBe('07:00');
    expect(slots.at(-1)).toBe('22:00');
    expect(slots).toHaveLength(31);
  });
});
