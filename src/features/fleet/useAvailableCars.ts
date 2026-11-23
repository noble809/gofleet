import { fetchListings, type ListingQuery } from '@/lib/api/catalog';
import { useAsync } from '@/lib/useAsync';

/** Cars in one market; with dates, only those free for the whole period (checked by the database). */
export function useAvailableCars(query: ListingQuery) {
  const key = [query.country, query.branchId ?? '', query.from?.toISOString() ?? '', query.to?.toISOString() ?? ''].join('|');
  return useAsync(`cars:${key}`, () => fetchListings(query));
}
