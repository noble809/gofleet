/**
 * Sample bookings and maintenance for the admin area in demo mode, placed around
 * "today" so the dashboard always has pickups, returns and deliveries to show.
 * Customers and licences are fictional (example.com addresses).
 */
import type { AdminBookingDetail, LicenceStatus, MaintenanceBlock } from '@/types/admin';
import type { BookingStatus, Lang, PickupType } from '@/types/domain';
import { addDays, joinWallTime, todayIn, wallTimeToUtc } from './dates';
import { demoBranches, demoCars, demoCategoryPrices, demoExtras } from './demo-data';
import { quote } from './pricing';

interface Template {
  car: string;
  start: number;
  days: number;
  status: BookingStatus;
  name: string;
  pickup?: PickupType;
  licence?: LicenceStatus;
  full?: boolean;
  childSeats?: number;
}

const TEMPLATES: Template[] = [
  { car: 'range-rover-sport-london', start: -2, days: 4, status: 'picked_up', name: 'Amelia Hart', licence: 'checked', full: true },
  { car: 'range-rover-sport-london', start: 5, days: 4, status: 'confirmed', name: 'Oliver Grant', pickup: 'delivery', full: true, childSeats: 1 },
  { car: 'mercedes-s-class-london', start: 0, days: 3, status: 'confirmed', name: 'Isla Bennett', licence: 'checked' },
  { car: 'tesla-model-y-london', start: -6, days: 4, status: 'returned', name: 'Noah Fletcher', licence: 'checked' },
  { car: 'tesla-model-y-london', start: 1, days: 3, status: 'confirmed', name: 'Ava Whitmore' },
  { car: 'bmw-x5-heathrow', start: -3, days: 3, status: 'picked_up', name: 'George Ellison', licence: 'checked', full: true },
  { car: 'bmw-x5-heathrow', start: 8, days: 2, status: 'pending', name: 'Charlotte Doyle' },
  { car: 'mercedes-v-class-heathrow', start: 0, days: 2, status: 'confirmed', name: 'Freya Lawson', pickup: 'delivery', childSeats: 2 },
  { car: 'porsche-taycan-manchester', start: 2, days: 3, status: 'confirmed', name: 'Harry Pemberton' },
  { car: 'porsche-taycan-manchester', start: -20, days: 2, status: 'cancelled', name: 'Mia Calloway' },
  { car: 'volvo-xc90-manchester', start: -10, days: 3, status: 'returned', name: 'Ella Morton', licence: 'checked' },
  { car: 'volvo-xc90-manchester', start: 12, days: 7, status: 'confirmed', name: 'Jack Thornton', childSeats: 2 },
  { car: 'range-rover-sport-paris', start: 0, days: 4, status: 'confirmed', name: 'Camille Laurent', full: true, childSeats: 1 },
  { car: 'bmw-7-series-paris', start: -1, days: 4, status: 'picked_up', name: 'Hugo Martin', licence: 'checked' },
  { car: 'polestar-3-paris', start: 3, days: 3, status: 'confirmed', name: 'Léa Dubois' },
  { car: 'audi-q7-paris-cdg', start: -4, days: 4, status: 'picked_up', name: 'Arthur Girard', licence: 'checked', full: true },
  { car: 'mercedes-v-class-paris-cdg', start: 1, days: 2, status: 'confirmed', name: 'Chloé Lefèvre', pickup: 'delivery' },
  { car: 'porsche-cayenne-lyon', start: 6, days: 4, status: 'confirmed', name: 'Louis Mercier', licence: 'checked' },
  { car: 'bmw-ix-lyon', start: -8, days: 3, status: 'returned', name: 'Manon Roussel', licence: 'checked' },
  { car: 'mercedes-s-class-nice', start: 2, days: 7, status: 'confirmed', name: 'Jules Fontaine', full: true },
  { car: 'mercedes-s-class-nice', start: -15, days: 3, status: 'cancelled', name: 'Sophie Marchand' },
];

const MAINTENANCE: Array<{ car: string; start: number; days: number; reason: string }> = [
  { car: 'volvo-xc90-manchester', start: 4, days: 4, reason: 'Annual service' },
  { car: 'polestar-3-paris', start: -1, days: 2, reason: 'Tyre change' },
];

const uuid = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const email = (name: string) =>
  `${name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '.')}@example.com`;

export function generateDemoBookings(now: Date): { bookings: AdminBookingDetail[]; maintenance: MaintenanceBlock[] } {
  const at = (tz: string, offset: number) => wallTimeToUtc(joinWallTime(addDays(todayIn(tz, now), offset), '10:00'), tz);

  const bookings = TEMPLATES.map((tpl, i): AdminBookingDetail => {
    const car = demoCars.find((c) => c.slug === tpl.car)!;
    const branch = demoBranches.find((b) => b.id === car.branchId)!;
    const lang: Lang = branch.country === 'FR' ? 'fr' : 'en';
    const extras = demoExtras.filter((e) => e.currency === branch.currency);
    const full = extras.find((e) => e.code === 'protection_full')!;
    const seat = extras.find((e) => e.code === 'child_seat')!;
    const pickupType = tpl.pickup ?? 'branch';
    const dailyPrice = car.dailyPriceOverride ?? demoCategoryPrices[branch.currency][car.category];
    const deliveryFee = pickupType === 'delivery' ? branch.deliveryFee : 0;
    const q = quote({
      currency: branch.currency,
      dailyPrice,
      days: tpl.days,
      protection: tpl.full ? full : null,
      extras: tpl.childSeats ? [{ extra: seat, quantity: tpl.childSeats }] : [],
      deliveryFee,
    });
    const pickupAt = at(branch.timezone, tpl.start);
    const paid = tpl.status !== 'pending' && !(tpl.status === 'cancelled' && i % 2 === 0);
    return {
      id: uuid('40000000', i + 1),
      reference: `GF-${branch.code}-${String(10000 + ((i * 7919) % 89999)).padStart(5, '0')}`,
      status: tpl.status,
      carId: car.id,
      car: { make: car.make, model: car.model, category: car.category, slug: car.slug },
      branch: { id: branch.id, name: branch.name, code: branch.code, timezone: branch.timezone },
      pickupAt,
      returnAt: at(branch.timezone, tpl.start + tpl.days),
      pickupType,
      deliveryAddress: pickupType === 'delivery' ? `${10 + i} ${branch.addressLine}, ${branch.postcode} ${branch.city}` : null,
      contactName: tpl.name,
      contactEmail: email(tpl.name),
      contactPhone: branch.country === 'FR' ? '+33 1 23 45 67 89' : '+44 20 7946 0000',
      days: tpl.days,
      dailyPrice,
      deliveryFee,
      total: q.total,
      currency: branch.currency,
      locale: lang,
      licenceStatus: tpl.licence ?? 'pending',
      holdExpiresAt: tpl.status === 'pending' ? new Date(now.getTime() + 12 * 60_000) : null,
      paidAt: paid ? new Date(pickupAt.getTime() - 14 * 86_400_000) : null,
      stripePaymentId: paid ? `ch_demo_${i + 1}` : null,
      cancelledReason: tpl.status === 'cancelled' ? (paid ? 'customer_request' : 'hold_expired') : null,
      // A paid booking that was cancelled has been refunded in full (open question #6).
      refundStatus: tpl.status === 'cancelled' && paid ? 'refunded' : null,
      refundedAt: tpl.status === 'cancelled' && paid ? new Date(pickupAt.getTime() - 3 * 86_400_000) : null,
      createdAt: new Date(pickupAt.getTime() - 15 * 86_400_000),
      drivers: [
        {
          id: uuid('50000000', i + 1),
          isPrimary: true,
          fullName: tpl.name,
          dateOfBirth: `19${70 + (i % 25)}-0${1 + (i % 9)}-1${i % 9}`,
          licenceNumber: `${tpl.name.split(' ')[1]!.toUpperCase().slice(0, 5)}${String(800000 + i * 1013).slice(0, 6)}`,
          licenceCountry: branch.country,
          licenceIssuedOn: `20${10 + (i % 10)}-05-01`,
          licenceExpiry: `20${32 + (i % 5)}-05-01`,
          heldThreeYears: true,
          licenceFrontPath: null,
          licenceBackPath: null,
        },
      ],
      extras: q.lines
        .filter((l) => l.kind === 'protection' || l.kind === 'extra')
        .map((l) => ({
          code: l.code,
          name: extras.find((e) => e.code === l.code)!.nameEn,
          quantity: l.quantity,
          priceSnapshot: l.unitPrice,
          pricing: 'per_day',
          lineTotal: l.total,
        })),
    };
  });

  const maintenance = MAINTENANCE.map((m, i): MaintenanceBlock => {
    const car = demoCars.find((c) => c.slug === m.car)!;
    const branch = demoBranches.find((b) => b.id === car.branchId)!;
    return {
      id: uuid('60000000', i + 1),
      carId: car.id,
      from: wallTimeToUtc(joinWallTime(addDays(todayIn(branch.timezone, now), m.start), '00:00'), branch.timezone),
      to: wallTimeToUtc(joinWallTime(addDays(todayIn(branch.timezone, now), m.start + m.days), '00:00'), branch.timezone),
      reason: m.reason,
    };
  });

  return { bookings, maintenance };
}
