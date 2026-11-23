import { checkAvailability } from '@/lib/api/catalog';
import { useAsync } from '@/lib/useAsync';

/** Is this car free for the period? Skipped (loading never starts) when there's no period. */
export function useAvailability(carId: string | undefined, period: { from: Date; to: Date } | null) {
  const key = carId && period ? `avail:${carId}:${period.from.toISOString()}:${period.to.toISOString()}` : null;
  return useAsync(key, () => checkAvailability(carId!, period!.from, period!.to));
}
