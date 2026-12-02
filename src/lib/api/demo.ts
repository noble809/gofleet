/**
 * Demo-mode answers built from src/lib/demo-data.ts (the same data as seed.sql).
 * Mirrors the car_listings view: effective price = car override ?? category price.
 */
import type { Branch, CarListing, Country, Currency, Extra } from '@/types/domain';
import { demoBranches, demoCars, demoCategoryPrices, demoExtras } from '../demo-data';
import { carPhotos } from '../images';
import type { ListingQuery } from './catalog';

const branchById = new Map(demoBranches.map((b) => [b.id, b]));

const listings: CarListing[] = demoCars.map((car) => {
  const branch = branchById.get(car.branchId)!;
  const { dailyPriceOverride, ...rest } = car;
  return {
    ...rest,
    photos: carPhotos(car.slug, car.photos),
    dailyPrice: dailyPriceOverride ?? demoCategoryPrices[branch.currency][car.category],
    currency: branch.currency,
    branch: {
      id: branch.id,
      code: branch.code,
      slug: branch.slug,
      name: branch.name,
      city: branch.city,
      country: branch.country,
      timezone: branch.timezone,
    },
  };
});

const delay = <T,>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(value), 150));

export function demoBranchesFor(country: Country): Promise<Branch[]> {
  return delay(demoBranches.filter((b) => b.country === country));
}

export function demoAvailableListings(query: ListingQuery): Promise<CarListing[]> {
  return delay(
    listings
      .filter((l) => l.branch.country === query.country)
      .filter((l) => !query.branchId || l.branchId === query.branchId)
      .sort((a, b) => a.dailyPrice - b.dailyPrice),
  );
}

export function demoListingBySlug(slug: string): Promise<CarListing | null> {
  return delay(listings.find((l) => l.slug === slug) ?? null);
}

export function demoExtrasFor(currency: Currency): Promise<Extra[]> {
  return delay(demoExtras.filter((e) => e.currency === currency).sort((a, b) => a.sortOrder - b.sortOrder));
}
