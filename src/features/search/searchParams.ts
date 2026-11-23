/**
 * The search lives in the URL so it can be shared and survives reloads:
 *   /en/fleet?mode=branch&branch=london-kings-cross&from=2026-12-11T10:00&to=2026-12-15T10:00&category=suv
 * `from`/`to` are wall-clock times at the branch (one time zone per market).
 * Anything malformed is dropped rather than trusted.
 */
import { addDays, isWallTime, joinWallTime, todayIn, wallTimeToUtc } from '@/lib/dates';
import type { CarCategory, PickupType, Transmission } from '@/types/domain';

export const CATEGORIES: CarCategory[] = ['suv', 'luxury', 'electric', 'van'];
export const TRANSMISSIONS: Transmission[] = ['automatic', 'manual'];
export const SEAT_OPTIONS = [4, 5, 7] as const;
export type SortKey = 'priceAsc' | 'priceDesc' | 'seats';
export const SORT_KEYS: SortKey[] = ['priceAsc', 'priceDesc', 'seats'];

export interface SearchState {
  mode: PickupType;
  branch?: string;
  from?: string;
  to?: string;
  category?: CarCategory;
  seats?: number;
  transmission?: Transmission;
  /** Max daily price in minor units of the market currency. */
  maxPrice?: number;
  sort: SortKey;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function oneOf<T extends string>(value: string | null, options: readonly T[]): T | undefined {
  return options.find((o) => o === value);
}

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d{1,7}$/.test(value)) return undefined;
  const n = Number(value);
  return n > 0 ? n : undefined;
}

export function parseSearch(params: URLSearchParams): SearchState {
  const from = params.get('from');
  const to = params.get('to');
  const branch = params.get('branch');
  const datesOk = isWallTime(from) && isWallTime(to) && from < to;
  return {
    mode: params.get('mode') === 'delivery' ? 'delivery' : 'branch',
    branch: branch && SLUG.test(branch) ? branch : undefined,
    from: datesOk ? from : undefined,
    to: datesOk ? to : undefined,
    category: oneOf(params.get('category'), CATEGORIES),
    seats: oneOf(params.get('seats'), SEAT_OPTIONS.map(String)) ? Number(params.get('seats')) : undefined,
    transmission: oneOf(params.get('transmission'), TRANSMISSIONS),
    maxPrice: positiveInt(params.get('maxPrice')),
    sort: oneOf(params.get('sort'), SORT_KEYS) ?? 'priceAsc',
  };
}

export function toSearchParams(state: Partial<SearchState>): URLSearchParams {
  const params = new URLSearchParams();
  if (state.mode === 'delivery') params.set('mode', 'delivery');
  if (state.branch) params.set('branch', state.branch);
  if (state.from && state.to) {
    params.set('from', state.from);
    params.set('to', state.to);
  }
  if (state.category) params.set('category', state.category);
  if (state.seats) params.set('seats', String(state.seats));
  if (state.transmission) params.set('transmission', state.transmission);
  if (state.maxPrice) params.set('maxPrice', String(state.maxPrice));
  if (state.sort && state.sort !== 'priceAsc') params.set('sort', state.sort);
  return params;
}

/** UTC period for the search, or null when no (valid) dates were chosen. */
export function searchPeriod(state: SearchState, timeZone: string): { from: Date; to: Date } | null {
  if (!state.from || !state.to) return null;
  return { from: wallTimeToUtc(state.from, timeZone), to: wallTimeToUtc(state.to, timeZone) };
}

/** Pre-filled dates for a new search: tomorrow 10:00 → three days later, 10:00. */
export function defaultDates(timeZone: string, now: Date = new Date()): { from: string; to: string } {
  const tomorrow = addDays(todayIn(timeZone, now), 1);
  return { from: joinWallTime(tomorrow, '10:00'), to: joinWallTime(addDays(tomorrow, 3), '10:00') };
}

/** Half-hour slots within opening hours, e.g. 07:00 … 22:00. */
export function timeSlots(opensAt = '07:00', closesAt = '22:00'): string[] {
  const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const slots: string[] = [];
  for (let m = toMinutes(opensAt); m <= toMinutes(closesAt); m += 30) {
    slots.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  }
  return slots;
}
