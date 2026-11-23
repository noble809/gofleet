import type { CarListing } from '@/types/domain';
import type { SearchState, SortKey } from '../search/searchParams';

export type FleetFilters = Pick<SearchState, 'category' | 'seats' | 'transmission' | 'maxPrice'>;

export function applyFilters(cars: readonly CarListing[], filters: FleetFilters): CarListing[] {
  return cars.filter(
    (car) =>
      (!filters.category || car.category === filters.category) &&
      (!filters.seats || car.seats >= filters.seats) &&
      (!filters.transmission || car.transmission === filters.transmission) &&
      (!filters.maxPrice || car.dailyPrice <= filters.maxPrice),
  );
}

export function sortCars(cars: readonly CarListing[], sort: SortKey): CarListing[] {
  const byName = (a: CarListing, b: CarListing) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`);
  const sorted = [...cars];
  switch (sort) {
    case 'priceAsc':
      return sorted.sort((a, b) => a.dailyPrice - b.dailyPrice || byName(a, b));
    case 'priceDesc':
      return sorted.sort((a, b) => b.dailyPrice - a.dailyPrice || byName(a, b));
    case 'seats':
      return sorted.sort((a, b) => b.seats - a.seats || a.dailyPrice - b.dailyPrice);
  }
}

export function activeFilterCount(filters: FleetFilters): number {
  return [filters.category, filters.seats, filters.transmission, filters.maxPrice].filter(Boolean).length;
}

/** Price slider bounds in whole currency units, rounded out to tens. */
export function priceBounds(cars: readonly CarListing[]): { min: number; max: number } | null {
  if (cars.length === 0) return null;
  const prices = cars.map((c) => c.dailyPrice / 100);
  return { min: Math.floor(Math.min(...prices) / 10) * 10, max: Math.ceil(Math.max(...prices) / 10) * 10 };
}
