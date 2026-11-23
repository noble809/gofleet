// GENERATED from src/lib/dates.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
/**
 * Time-zone helpers without a date library.
 *
 * Bookings are stored as UTC instants (timestamptz / tstzrange). Customers pick
 * wall-clock times at a branch ("11 Dec, 10:00 in London"), so the UI converts
 * between a branch-local "wall time" string and a UTC Date.
 *
 * Wall time format: "YYYY-MM-DDTHH:MM" (same as <input type="datetime-local">).
 */

const WALL_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_MS = 86_400_000;

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatters.set(timeZone, f);
  }
  return f;
}

/** The wall-clock fields of `date` in `timeZone`, packed as if they were UTC. */
function wallClockAsUtcMs(date: Date, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const p of partsFormatter(timeZone).formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour!,
    parts.minute!,
    parts.second!,
  );
}

/** Offset of `timeZone` from UTC at `date`, in ms (London summer = +3_600_000). */
export function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const wholeSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return wallClockAsUtcMs(new Date(wholeSeconds), timeZone) - wholeSeconds;
}

export function isWallTime(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = WALL_TIME.exec(value);
  if (!m) return false;
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  const probe = new Date(Date.UTC(y, mo - 1, d, h, mi));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === mo - 1 &&
    probe.getUTCDate() === d &&
    h < 24 &&
    mi < 60
  );
}

/** "2026-12-11T10:00" at Europe/London → the UTC instant. */
export function wallTimeToUtc(wallTime: string, timeZone: string): Date {
  if (!isWallTime(wallTime)) throw new RangeError(`Invalid wall time: ${wallTime}`);
  const [, y, mo, d, h, mi] = WALL_TIME.exec(wallTime)!.map(Number) as number[];
  const asUtc = Date.UTC(y!, mo! - 1, d!, h!, mi!);
  // First guess with the offset at that moment, then correct once around DST changes.
  const first = asUtc - timeZoneOffsetMs(new Date(asUtc), timeZone);
  const second = asUtc - timeZoneOffsetMs(new Date(first), timeZone);
  return new Date(second);
}

/** UTC instant → "YYYY-MM-DDTHH:MM" in `timeZone`. */
export function utcToWallTime(date: Date, timeZone: string): string {
  return new Date(wallClockAsUtcMs(date, timeZone)).toISOString().slice(0, 16);
}

/** "YYYY-MM-DD" part of a wall time. */
export function wallDate(wallTime: string): string {
  return wallTime.slice(0, 10);
}

/** "HH:MM" part of a wall time. */
export function wallClock(wallTime: string): string {
  return wallTime.slice(11, 16);
}

export function joinWallTime(date: string, time: string): string {
  return `${date}T${time}`;
}

/** Add whole days to a "YYYY-MM-DD" date. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Today's date ("YYYY-MM-DD") in `timeZone`. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return utcToWallTime(now, timeZone).slice(0, 10);
}

/**
 * Whole days between two wall times on the branch's clock, rounded up.
 * Uses wall-clock time so a DST change never adds or removes a day
 * (10:00 → 10:00 four days later is 4 days, even across the clocks changing).
 */
export function wallDaysBetween(startWall: string, endWall: string): number {
  if (!isWallTime(startWall) || !isWallTime(endWall)) {
    throw new RangeError('Invalid wall time');
  }
  const start = Date.parse(`${startWall}:00Z`);
  const end = Date.parse(`${endWall}:00Z`);
  return Math.ceil((end - start) / DAY_MS);
}
