/**
 * Demo-mode admin: an in-memory copy of the demo fleet plus sample bookings around today.
 * Applies the same rules as the database (status transitions, no overlapping maintenance)
 * so the admin area behaves the same. Changes reset on reload.
 */
import type { AdminBookingDetail, AdminCar, CategoryPrices, MaintenanceBlock } from '@/types/admin';
import type { Branch } from '@/types/domain';
import { staffActions } from '../bookingStatus';
import { generateDemoBookings } from '../demo-bookings';
import { demoBranches, demoCars, demoCategoryPrices } from '../demo-data';
import type { AdminApi, Range } from './admin';
import { AdminError } from './adminErrors';

interface Store {
  bookings: AdminBookingDetail[];
  maintenance: MaintenanceBlock[];
  cars: AdminCar[];
  prices: CategoryPrices;
  branches: Branch[];
}

let store: Store | null = null;
let nextId = 1;

function db(): Store {
  if (!store) {
    const { bookings, maintenance } = generateDemoBookings(new Date());
    const prices = structuredClone(demoCategoryPrices);
    const branches = structuredClone(demoBranches);
    store = {
      bookings,
      maintenance,
      prices,
      branches,
      cars: demoCars.map((c) => {
        const branch = branches.find((b) => b.id === c.branchId)!;
        return {
          id: c.id,
          slug: c.slug,
          branchId: c.branchId,
          branchName: branch.name,
          currency: branch.currency,
          make: c.make,
          model: c.model,
          year: c.year,
          category: c.category,
          seats: c.seats,
          doors: c.doors,
          luggage: c.luggage,
          transmission: c.transmission,
          fuel: c.fuel,
          rangeKm: c.rangeKm,
          dailyPriceOverride: c.dailyPriceOverride,
          dailyPrice: c.dailyPriceOverride ?? prices[branch.currency][c.category],
          descriptionEn: c.descriptionEn,
          descriptionFr: c.descriptionFr,
          isActive: true,
        };
      }),
    };
  }
  return store;
}

/** For tests: start from a fresh store. */
export function resetDemoAdmin(): void {
  store = null;
}

const delay = <T,>(value: T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), 120));
const overlaps = (a: Range, b: Range) => a.from < b.to && b.from < a.to;
const holds = (b: AdminBookingDetail) =>
  ['confirmed', 'out_for_delivery', 'picked_up'].includes(b.status) ||
  (b.status === 'pending' && (b.holdExpiresAt?.getTime() ?? 0) > Date.now());

function refreshPrices(s: Store) {
  for (const car of s.cars) car.dailyPrice = car.dailyPriceOverride ?? s.prices[car.currency][car.category];
}

export const demoAdminApi: AdminApi = {
  demo: true,
  role: () => delay('admin' as const),

  bookings: (range) =>
    delay(
      db()
        .bookings.filter((b) => overlaps(range, { from: b.pickupAt, to: b.returnAt }))
        .map(({ drivers: _d, extras: _e, ...b }) => b)
        .sort((a, b) => a.pickupAt.getTime() - b.pickupAt.getTime()),
    ),

  booking: (reference) => delay(db().bookings.find((b) => b.reference === reference.toUpperCase()) ?? null),

  async setStatus(id, status) {
    if (status === 'cancelled') return demoAdminApi.cancelBooking(id);
    const booking = db().bookings.find((b) => b.id === id);
    if (!booking) throw new AdminError('invalid');
    if (!staffActions(booking.status, booking.pickupType).includes(status)) throw new AdminError('invalid');
    booking.status = status;
    await delay(null);
  },

  async cancelBooking(id) {
    const booking = db().bookings.find((b) => b.id === id);
    if (!booking) throw new AdminError('invalid');
    if (booking.status !== 'cancelled') {
      if (!staffActions(booking.status, booking.pickupType).includes('cancelled')) throw new AdminError('invalid');
      booking.status = 'cancelled';
      booking.cancelledReason = 'staff';
    }
    // Like the server: a paid booking is refunded in full (here, instantly and pretend).
    if (booking.paidAt && booking.refundStatus !== 'refunded') {
      booking.refundStatus = 'refunded';
      booking.refundedAt = new Date();
    }
    await delay(null);
  },

  async setLicenceStatus(id, status) {
    const booking = db().bookings.find((b) => b.id === id);
    if (!booking) throw new AdminError('invalid');
    booking.licenceStatus = status;
    await delay(null);
  },

  licencePhotoUrl: () => delay(null),

  cars: () => delay(db().cars),

  async saveCar(input, id) {
    const s = db();
    if (s.cars.some((c) => c.slug === input.slug && c.id !== id)) throw new AdminError('invalid', 'slug');
    const branch = s.branches.find((b) => b.id === input.branchId)!;
    const car: AdminCar = {
      ...input,
      id: id ?? `demo-car-${nextId++}`,
      rangeKm: input.fuel === 'electric' ? input.rangeKm : null,
      branchName: branch.name,
      currency: branch.currency,
      dailyPrice: 0,
    };
    const index = s.cars.findIndex((c) => c.id === id);
    if (index >= 0) s.cars[index] = car;
    else s.cars.push(car);
    refreshPrices(s);
    await delay(null);
  },

  maintenance: (range) => delay(db().maintenance.filter((m) => overlaps(range, m))),

  async addMaintenance({ carId, from, to, reason }) {
    const s = db();
    if (to <= from) throw new AdminError('invalid');
    const period = { from, to };
    const clash =
      s.bookings.some((b) => b.carId === carId && holds(b) && overlaps(period, { from: b.pickupAt, to: b.returnAt })) ||
      s.maintenance.some((m) => m.carId === carId && overlaps(period, m));
    if (clash) throw new AdminError('conflict');
    s.maintenance.push({ id: `demo-maintenance-${nextId++}`, carId, from, to, reason });
    await delay(null);
  },

  async deleteMaintenance(id) {
    const s = db();
    s.maintenance = s.maintenance.filter((m) => m.id !== id);
    await delay(null);
  },

  branches: () => delay(db().branches),

  categoryPrices: () => delay(db().prices),

  async saveCategoryPrices(prices) {
    const s = db();
    s.prices = structuredClone(prices);
    refreshPrices(s);
    await delay(null);
  },

  async saveDeliveryFee(branchId, fee) {
    const branch = db().branches.find((b) => b.id === branchId);
    if (!branch) throw new AdminError('invalid');
    branch.deliveryFee = fee;
    await delay(null);
  },
};
