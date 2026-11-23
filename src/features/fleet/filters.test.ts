import { describe, expect, it } from 'vitest';
import { demoAvailableListings } from '@/lib/api/demo';
import { activeFilterCount, applyFilters, priceBounds, sortCars } from './filters';

const gb = await demoAvailableListings({ country: 'GB' });

describe('fleet filters', () => {
  it('starts from the 7 English demo cars, all in GBP', () => {
    expect(gb).toHaveLength(7);
    expect(gb.every((c) => c.currency === 'GBP')).toBe(true);
  });

  it('filters by category, seats, transmission and max price', () => {
    expect(applyFilters(gb, { category: 'suv' }).map((c) => c.slug)).toEqual([
      'volvo-xc90-manchester',
      'bmw-x5-heathrow',
      'range-rover-sport-london',
    ]);
    expect(applyFilters(gb, { seats: 7 }).every((c) => c.seats >= 7)).toBe(true);
    expect(applyFilters(gb, { maxPrice: 130_00 }).every((c) => c.dailyPrice <= 130_00)).toBe(true);
    expect(applyFilters(gb, { transmission: 'manual' })).toHaveLength(0);
  });

  it('combines filters', () => {
    expect(applyFilters(gb, { category: 'suv', seats: 7 }).map((c) => c.slug)).toEqual(['volvo-xc90-manchester']);
  });

  it('sorts by price both ways and by seats', () => {
    const asc = sortCars(gb, 'priceAsc').map((c) => c.dailyPrice);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    expect(sortCars(gb, 'priceDesc')[0]!.dailyPrice).toBe(Math.max(...asc));
    expect(sortCars(gb, 'seats')[0]!.seats).toBe(7);
  });

  it('counts active filters and computes slider bounds', () => {
    expect(activeFilterCount({})).toBe(0);
    expect(activeFilterCount({ category: 'van', maxPrice: 100_00 })).toBe(2);
    expect(priceBounds(gb)).toEqual({ min: 90, max: 190 });
    expect(priceBounds([])).toBeNull();
  });
});
