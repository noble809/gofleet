import { adminApi, type Range } from '@/lib/api/admin';
import { useAsync } from '@/lib/useAsync';

const key = (r: Range) => `${r.from.toISOString()}|${r.to.toISOString()}`;

/** The current user's role (keyed by user, so a different sign-in refetches it). */
export function useRole(userKey: string | null) {
  return useAsync(userKey ? `admin:role:${userKey}` : null, () => adminApi.role());
}

export function useAdminBookings(range: Range, version = 0) {
  return useAsync(`admin:bookings:${key(range)}#${version}`, () => adminApi.bookings(range));
}

export function useAdminBooking(reference: string, version = 0) {
  return useAsync(`admin:booking:${reference}#${version}`, () => adminApi.booking(reference));
}

export function useAdminCars(version = 0) {
  return useAsync(`admin:cars#${version}`, () => adminApi.cars());
}

export function useMaintenance(range: Range, version = 0) {
  return useAsync(`admin:maintenance:${key(range)}#${version}`, () => adminApi.maintenance(range));
}

export function useAdminBranches(version = 0) {
  return useAsync(`admin:branches#${version}`, () => adminApi.branches());
}

export function useCategoryPrices(version = 0) {
  return useAsync(`admin:prices#${version}`, () => adminApi.categoryPrices());
}

/** A window of days around now, stable for the page's lifetime (ms precision would refetch forever). */
export function daysAround(now: number, before: number, after: number): Range {
  const day = 86_400_000;
  const midnight = Math.floor(now / day) * day;
  return { from: new Date(midnight - before * day), to: new Date(midnight + after * day) };
}
