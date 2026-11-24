/** Dashboard figures, computed from the bookings around today (each on its branch's clock). */
import { addDays, todayIn, utcToWallTime } from '@/lib/dates';
import type { AdminBooking } from '@/types/admin';
import type { Currency } from '@/types/domain';

const day = (date: Date, tz: string) => utcToWallTime(date, tz).slice(0, 10);

export interface DashboardStats {
  /** Collections at a branch today (confirmed). */
  pickupsToday: AdminBooking[];
  /** Deliveries today (confirmed or already out). */
  deliveriesToday: AdminBooking[];
  /** Cars due back today. */
  returnsToday: AdminBooking[];
  onRent: number;
  /** Paid bookings starting in the next 7 days whose licence isn't checked yet. */
  licencesToCheck: AdminBooking[];
  next7Days: { count: number; revenue: Partial<Record<Currency, number>> };
}

export function dashboardStats(bookings: readonly AdminBooking[], now: Date): DashboardStats {
  const today = (b: AdminBooking) => todayIn(b.branch.timezone, now);
  const startsToday = (b: AdminBooking) => day(b.pickupAt, b.branch.timezone) === today(b);
  const endsToday = (b: AdminBooking) => day(b.returnAt, b.branch.timezone) === today(b);
  const startsWithinWeek = (b: AdminBooking) => {
    const start = day(b.pickupAt, b.branch.timezone);
    return start >= today(b) && start < addDays(today(b), 7);
  };
  const paid = (b: AdminBooking) => b.status === 'confirmed' || b.status === 'out_for_delivery';
  const byPickup = (a: AdminBooking, b: AdminBooking) => a.pickupAt.getTime() - b.pickupAt.getTime();

  const upcoming = bookings.filter((b) => paid(b) && startsWithinWeek(b));
  const revenue: Partial<Record<Currency, number>> = {};
  for (const b of upcoming) revenue[b.currency] = (revenue[b.currency] ?? 0) + b.total;

  return {
    pickupsToday: bookings.filter((b) => b.status === 'confirmed' && b.pickupType === 'branch' && startsToday(b)).sort(byPickup),
    deliveriesToday: bookings.filter((b) => paid(b) && b.pickupType === 'delivery' && startsToday(b)).sort(byPickup),
    returnsToday: bookings
      .filter((b) => b.status === 'picked_up' && endsToday(b))
      .sort((a, b) => a.returnAt.getTime() - b.returnAt.getTime()),
    onRent: bookings.filter((b) => b.status === 'picked_up').length,
    licencesToCheck: upcoming.filter((b) => b.licenceStatus === 'pending').sort(byPickup),
    next7Days: { count: upcoming.length, revenue },
  };
}
