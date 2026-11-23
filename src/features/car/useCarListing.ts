import { fetchListingBySlug } from '@/lib/api/catalog';
import { useAsync } from '@/lib/useAsync';

export function useCarListing(slug: string) {
  return useAsync(`car:${slug}`, () => fetchListingBySlug(slug));
}
