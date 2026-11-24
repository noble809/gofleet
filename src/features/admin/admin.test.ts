import { beforeEach, describe, expect, it } from 'vitest';
import { adminApi } from '@/lib/api/admin';
import { AdminError } from '@/lib/api/adminErrors';
import { resetDemoAdmin } from '@/lib/api/adminDemo';
import { staffActions, transitionAllowed } from '@/lib/bookingStatus';
import { generateDemoBookings } from '@/lib/demo-bookings';
import { dashboardStats } from './dashboard';
import { dayColumns, placeBar, weekStart } from './timelineLayout';

describe('booking status rules', () => {
  it('lets staff move bookings along but never confirm a payment', () => {
    expect(staffActions('pending', 'branch')).toEqual(['cancelled']);
    expect(staffActions('confirmed', 'branch')).toEqual(['picked_up', 'cancelled']);
    expect(staffActions('confirmed', 'delivery')).toEqual(['out_for_delivery', 'cancelled']);
    expect(staffActions('out_for_delivery', 'delivery')).toEqual(['picked_up', 'cancelled']);
    expect(staffActions('picked_up', 'branch')).toEqual(['returned']);
    expect(staffActions('returned', 'branch')).toEqual([]);
    expect(staffActions('cancelled', 'branch')).toEqual([]);
    expect(transitionAllowed('pending', 'confirmed', 'branch')).toBe(true); // webhook only (enforced in SQL)
  });
});

describe('timeline', () => {
  const cols = dayColumns('2026-12-07', 14);

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-11')).toBe('2026-12-07');
    expect(weekStart('2026-12-07')).toBe('2026-12-07');
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
  });

  it('covers the rental days on the branch calendar', () => {
    // Fri 11 Dec 10:00 → Tue 15 Dec 10:00 in London = 5 cells from index 4.
    expect(placeBar(new Date('2026-12-11T10:00Z'), new Date('2026-12-15T10:00Z'), cols, 'Europe/London')).toEqual({
      start: 4,
      span: 5,
      clippedStart: false,
      clippedEnd: false,
    });
    // A block ending at midnight doesn't take the next day.
    expect(placeBar(new Date('2026-12-08T00:00Z'), new Date('2026-12-10T00:00Z'), cols, 'Europe/London')?.span).toBe(2);
  });

  it('clips to the window and skips what is outside', () => {
    expect(placeBar(new Date('2026-12-01T10:00Z'), new Date('2026-12-09T10:00Z'), cols, 'Europe/London')).toMatchObject({
      start: 0,
      span: 3,
      clippedStart: true,
    });
    expect(placeBar(new Date('2027-01-05T10:00Z'), new Date('2027-01-06T10:00Z'), cols, 'Europe/London')).toBeNull();
  });
});

describe('demo data and dashboard', () => {
  const now = new Date();
  const { bookings, maintenance } = generateDemoBookings(now);

  it('has something happening today in both markets', () => {
    const stats = dashboardStats(bookings, now);
    expect(stats.pickupsToday.length).toBeGreaterThan(0);
    expect(stats.returnsToday.length).toBeGreaterThan(0);
    expect(stats.deliveriesToday.length).toBeGreaterThan(0);
    expect(stats.onRent).toBeGreaterThan(0);
    expect(Object.keys(stats.next7Days.revenue).sort()).toEqual(['EUR', 'GBP']);
  });

  it('never double-books a car or overlaps maintenance in the sample data', () => {
    const active = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'returned');
    for (const a of active) {
      for (const b of active) {
        if (a !== b && a.carId === b.carId) expect(a.pickupAt < b.returnAt && b.pickupAt < a.returnAt).toBe(false);
      }
      for (const m of maintenance) {
        if (m.carId === a.carId) expect(a.pickupAt < m.to && m.from < a.returnAt).toBe(false);
      }
    }
  });

  it('prices each booking in its branch currency', () => {
    expect(bookings.filter((b) => b.reference.match(/GF-(LON|LHR|MAN)/)).every((b) => b.currency === 'GBP')).toBe(true);
    expect(bookings.filter((b) => b.reference.match(/GF-(PAR|CDG|LYO|NCE)/)).every((b) => b.currency === 'EUR')).toBe(true);
  });
});

describe('demo admin API (same rules as the database)', () => {
  beforeEach(() => resetDemoAdmin());
  const all = { from: new Date(Date.now() - 60 * 86_400_000), to: new Date(Date.now() + 60 * 86_400_000) };

  it('moves a booking along and refuses an illegal jump', async () => {
    const onRent = (await adminApi.bookings(all)).find((b) => b.status === 'picked_up')!;
    await expect(adminApi.setStatus(onRent.id, 'cancelled')).rejects.toBeInstanceOf(AdminError);
    await adminApi.setStatus(onRent.id, 'returned');
    expect((await adminApi.booking(onRent.reference))?.status).toBe('returned');
  });

  it('refuses maintenance over an active booking', async () => {
    const booked = (await adminApi.bookings(all)).find((b) => b.status === 'confirmed')!;
    await expect(
      adminApi.addMaintenance({ carId: booked.carId, from: booked.pickupAt, to: booked.returnAt, reason: 'Service' }),
    ).rejects.toMatchObject({ code: 'conflict' });
  });

  it('updates the price customers see when the category price changes', async () => {
    const prices = await adminApi.categoryPrices();
    prices.GBP.suv = 150_00;
    await adminApi.saveCategoryPrices(prices);
    const rangeRover = (await adminApi.cars()).find((c) => c.slug === 'range-rover-sport-london')!;
    expect(rangeRover.dailyPrice).toBe(150_00);
    const x5 = (await adminApi.cars()).find((c) => c.slug === 'bmw-x5-heathrow')!;
    expect(x5.dailyPrice).toBe(135_00); // its own override wins
  });
});
