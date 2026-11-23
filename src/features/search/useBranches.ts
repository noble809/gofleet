import { fetchBranches } from '@/lib/api/catalog';
import { useAsync } from '@/lib/useAsync';
import type { Country } from '@/types/domain';

export function useBranches(country: Country) {
  return useAsync(`branches:${country}`, () => fetchBranches(country));
}
