/** Availability timeline maths: one column per day, bars clipped to the visible window. */
import { addDays, utcToWallTime } from '@/lib/dates';
import type { BookingStatus } from '@/types/domain';

export type BarKind = 'held' | 'booked' | 'onRent' | 'returned' | 'maintenance';

export function dayColumns(start: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}

/** Monday of the week containing `date` ("YYYY-MM-DD"). */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return addDays(date, -weekday);
}

export function barKind(status: BookingStatus): BarKind | null {
  switch (status) {
    case 'pending':
      return 'held';
    case 'confirmed':
    case 'out_for_delivery':
      return 'booked';
    case 'picked_up':
      return 'onRent';
    case 'returned':
      return 'returned';
    case 'cancelled':
      return null;
  }
}

/**
 * Where a [from, to) period sits on the grid, on the branch's calendar.
 * A rental from Fri 10:00 to Tue 10:00 covers Fri–Tue (5 cells); ending exactly at
 * midnight doesn't take the next day.
 */
export function placeBar(
  from: Date,
  to: Date,
  columns: readonly string[],
  timeZone: string,
): { start: number; span: number; clippedStart: boolean; clippedEnd: boolean } | null {
  const first = columns[0];
  const last = columns.at(-1);
  if (!first || !last) return null;
  const fromDay = utcToWallTime(from, timeZone).slice(0, 10);
  const toDay = utcToWallTime(new Date(to.getTime() - 1), timeZone).slice(0, 10);
  if (toDay < first || fromDay > last) return null;
  const startDay = fromDay < first ? first : fromDay;
  const endDay = toDay > last ? last : toDay;
  const start = columns.indexOf(startDay);
  const end = columns.indexOf(endDay);
  return { start, span: end - start + 1, clippedStart: fromDay < first, clippedEnd: toDay > last };
}
