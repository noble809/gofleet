import { describe, expect, it } from 'vitest';
import { addDays, isWallTime, timeZoneOffsetMs, todayIn, utcToWallTime, wallTimeToUtc } from './dates';

describe('wallTimeToUtc', () => {
  it('converts London winter time (UTC+0)', () => {
    expect(wallTimeToUtc('2026-12-11T10:00', 'Europe/London').toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });

  it('converts London summer time (UTC+1)', () => {
    expect(wallTimeToUtc('2026-07-01T10:00', 'Europe/London').toISOString()).toBe('2026-07-01T09:00:00.000Z');
  });

  it('converts Paris winter time (UTC+1)', () => {
    expect(wallTimeToUtc('2026-12-11T10:00', 'Europe/Paris').toISOString()).toBe('2026-12-11T09:00:00.000Z');
  });

  it('handles the day the clocks change', () => {
    // 29 Mar 2026, Paris jumps 02:00 → 03:00. 10:00 that day is UTC+2.
    expect(wallTimeToUtc('2026-03-29T10:00', 'Europe/Paris').toISOString()).toBe('2026-03-29T08:00:00.000Z');
    // 25 Oct 2026, London falls back. 10:00 that day is UTC+0.
    expect(wallTimeToUtc('2026-10-25T10:00', 'Europe/London').toISOString()).toBe('2026-10-25T10:00:00.000Z');
  });

  it('round-trips through utcToWallTime', () => {
    for (const tz of ['Europe/London', 'Europe/Paris']) {
      for (const wall of ['2026-01-15T07:00', '2026-06-30T22:00', '2026-12-31T23:30']) {
        expect(utcToWallTime(wallTimeToUtc(wall, tz), tz)).toBe(wall);
      }
    }
  });

  it('rejects malformed input', () => {
    expect(() => wallTimeToUtc('2026-02-30T10:00', 'Europe/London')).toThrow(RangeError);
    expect(() => wallTimeToUtc('11/12/2026 10:00', 'Europe/London')).toThrow(RangeError);
  });
});

describe('helpers', () => {
  it('validates wall times', () => {
    expect(isWallTime('2026-12-11T10:00')).toBe(true);
    expect(isWallTime('2026-12-11T24:00')).toBe(false);
    expect(isWallTime('2026-13-01T10:00')).toBe(false);
    expect(isWallTime(42)).toBe(false);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('knows the offset', () => {
    expect(timeZoneOffsetMs(new Date('2026-07-01T12:00:00Z'), 'Europe/Paris')).toBe(2 * 3_600_000);
  });

  it("gives today's date in a time zone", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Paris.
    expect(todayIn('Europe/Paris', new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    expect(todayIn('Europe/London', new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });
});
