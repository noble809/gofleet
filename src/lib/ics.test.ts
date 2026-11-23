import { describe, expect, it } from 'vitest';
import { parseRange } from './api/bookings';
import { buildIcs } from './ics';

describe('buildIcs', () => {
  it('builds a UTC event with escaped text and CRLF lines', () => {
    const ics = buildIcs({
      uid: 'GF-LON-24817@gofleet',
      title: 'GoFleet: Range Rover Sport',
      start: new Date('2026-12-11T10:00:00Z'),
      end: new Date('2026-12-15T10:00:00Z'),
      location: "London King's Cross, Goods Way; N1C",
      description: 'Bring your licence\nRef GF-LON-24817',
      now: new Date('2026-11-23T12:00:00Z'),
    });
    expect(ics).toContain('DTSTART:20261211T100000Z\r\n');
    expect(ics).toContain('DTEND:20261215T100000Z\r\n');
    expect(ics).toContain("LOCATION:London King's Cross\\, Goods Way\\; N1C");
    expect(ics).toContain('DESCRIPTION:Bring your licence\\nRef GF-LON-24817');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('parseRange', () => {
  it('reads a PostgREST tstzrange', () => {
    const { from, to } = parseRange('["2026-12-11 10:00:00+00","2026-12-15 10:00:00+00")');
    expect(from.toISOString()).toBe('2026-12-11T10:00:00.000Z');
    expect(to.toISOString()).toBe('2026-12-15T10:00:00.000Z');
  });

  it('handles offsets and unquoted bounds', () => {
    const { from } = parseRange('[2026-12-11 11:00:00+01,2026-12-15 11:00:00+01)');
    expect(from.toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });
});
