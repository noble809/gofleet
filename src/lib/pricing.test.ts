import { describe, expect, it } from 'vitest';
import type { PriceableExtra } from './pricing';
import { PricingError, quote, rentalDays } from './pricing';

const gbp = (code: string, price: number, pricing: PriceableExtra['pricing'] = 'per_day', maxQuantity?: number): PriceableExtra => ({
  code,
  price,
  pricing,
  currency: 'GBP',
  maxQuantity,
});

describe('rentalDays', () => {
  it('counts whole days on the branch clock', () => {
    expect(rentalDays('2026-12-11T10:00', '2026-12-15T10:00')).toBe(4);
  });

  it('rounds a partial day up', () => {
    expect(rentalDays('2026-12-11T10:00', '2026-12-15T10:30')).toBe(5);
    expect(rentalDays('2026-12-11T10:00', '2026-12-11T18:00')).toBe(1);
  });

  it('is not affected by DST changes (wall-clock based)', () => {
    // UK clocks go back on 25 Oct 2026 — 10:00 → 10:00 is still 2 days.
    expect(rentalDays('2026-10-24T10:00', '2026-10-26T10:00')).toBe(2);
    // and forward on 28 Mar 2027.
    expect(rentalDays('2027-03-27T10:00', '2027-03-29T10:00')).toBe(2);
  });

  it('rejects a return before or equal to pick-up', () => {
    expect(() => rentalDays('2026-12-15T10:00', '2026-12-11T10:00')).toThrow(PricingError);
    expect(() => rentalDays('2026-12-11T10:00', '2026-12-11T10:00')).toThrow(PricingError);
  });
});

describe('quote', () => {
  it('matches the design sample booking in GBP (£700)', () => {
    // Range Rover Sport, 11–15 Dec: 4 × £145 + Full protection £24/day + child seat £6/day.
    const q = quote({
      currency: 'GBP',
      dailyPrice: 145_00,
      days: 4,
      protection: gbp('protection_full', 24_00),
      extras: [{ extra: gbp('child_seat', 6_00), quantity: 1 }],
    });
    expect(q.total).toBe(700_00);
    expect(q.lines.map((l) => [l.code, l.total])).toEqual([
      ['rental', 580_00],
      ['protection_full', 96_00],
      ['child_seat', 24_00],
    ]);
  });

  it('matches the design sample booking in EUR (816 €)', () => {
    const eur = (code: string, price: number): PriceableExtra => ({ code, price, pricing: 'per_day', currency: 'EUR' });
    const q = quote({
      currency: 'EUR',
      dailyPrice: 169_00,
      days: 4,
      protection: eur('protection_full', 28_00),
      extras: [{ extra: eur('child_seat', 7_00), quantity: 1 }],
    });
    expect(q.total).toBe(816_00);
    expect(q.currency).toBe('EUR');
  });

  it('charges per-booking extras once and per-day extras per day × quantity', () => {
    const q = quote({
      currency: 'GBP',
      dailyPrice: 100_00,
      days: 3,
      extras: [
        { extra: gbp('child_seat', 6_00, 'per_day', 3), quantity: 2 },
        { extra: gbp('cleaning', 15_00, 'per_booking'), quantity: 1 },
      ],
    });
    expect(q.lines.find((l) => l.code === 'child_seat')?.total).toBe(36_00);
    expect(q.lines.find((l) => l.code === 'cleaning')?.total).toBe(15_00);
    expect(q.lines.find((l) => l.code === 'cleaning')?.days).toBeNull();
    expect(q.total).toBe(300_00 + 36_00 + 15_00);
  });

  it('adds the delivery fee as its own line', () => {
    const q = quote({ currency: 'GBP', dailyPrice: 100_00, days: 1, deliveryFee: 25_00 });
    expect(q.lines.at(-1)).toMatchObject({ kind: 'delivery', total: 25_00 });
    expect(q.total).toBe(125_00);
  });

  it('skips zero-quantity extras and a free protection costs nothing', () => {
    const q = quote({
      currency: 'GBP',
      dailyPrice: 100_00,
      days: 2,
      protection: gbp('protection_basic', 0),
      extras: [{ extra: gbp('sat_nav', 5_00), quantity: 0 }],
    });
    expect(q.total).toBe(200_00);
    expect(q.lines.map((l) => l.code)).toEqual(['rental', 'protection_basic']);
  });

  it('never mixes currencies', () => {
    expect(() =>
      quote({
        currency: 'GBP',
        dailyPrice: 145_00,
        days: 1,
        extras: [{ extra: { code: 'child_seat', price: 7_00, pricing: 'per_day', currency: 'EUR' }, quantity: 1 }],
      }),
    ).toThrow(/EUR/);
  });

  it('rejects bad input a tampered client could send', () => {
    expect(() => quote({ currency: 'GBP', dailyPrice: 145.5, days: 1 })).toThrow(PricingError);
    expect(() => quote({ currency: 'GBP', dailyPrice: 0, days: 1 })).toThrow(PricingError);
    expect(() => quote({ currency: 'GBP', dailyPrice: 145_00, days: 0 })).toThrow(PricingError);
    expect(() => quote({ currency: 'GBP', dailyPrice: 145_00, days: 1.5 })).toThrow(PricingError);
    expect(() =>
      quote({ currency: 'GBP', dailyPrice: 145_00, days: 1, extras: [{ extra: gbp('child_seat', 6_00), quantity: -1 }] }),
    ).toThrow(PricingError);
    expect(() =>
      quote({ currency: 'GBP', dailyPrice: 145_00, days: 1, extras: [{ extra: gbp('sat_nav', 5_00, 'per_day', 1), quantity: 2 }] }),
    ).toThrow(/At most 1/);
    expect(() =>
      quote({
        currency: 'GBP',
        dailyPrice: 145_00,
        days: 1,
        extras: [
          { extra: gbp('sat_nav', 5_00), quantity: 1 },
          { extra: gbp('sat_nav', 5_00), quantity: 1 },
        ],
      }),
    ).toThrow(/Duplicate/);
  });
});
