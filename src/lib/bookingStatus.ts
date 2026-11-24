import type { BookingStatus, PickupType } from '../types/domain';

/**
 * Mirrors public.booking_transition_allowed() in the database — tests/db/admin.test.ts
 * checks every combination against it. The database is still the one enforcing it.
 *   pending → confirmed → out_for_delivery (delivery only) → picked_up → returned, + cancelled
 */
export function transitionAllowed(from: BookingStatus, to: BookingStatus, pickup: PickupType): boolean {
  if (from === to) return true;
  if (to === 'cancelled') return from === 'pending' || from === 'confirmed' || from === 'out_for_delivery';
  switch (from) {
    case 'pending':
      return to === 'confirmed';
    case 'confirmed':
      return (to === 'out_for_delivery' && pickup === 'delivery') || (to === 'picked_up' && pickup === 'branch');
    case 'out_for_delivery':
      return to === 'picked_up';
    case 'picked_up':
      return to === 'returned';
    default:
      return false;
  }
}

const STAFF_TARGETS: BookingStatus[] = ['out_for_delivery', 'picked_up', 'returned', 'cancelled'];

/** What staff can do next. Confirming a booking is the Stripe webhook's job, never staff's. */
export function staffActions(from: BookingStatus, pickup: PickupType): BookingStatus[] {
  return STAFF_TARGETS.filter((to) => to !== from && transitionAllowed(from, to, pickup));
}

export const ALL_STATUSES: BookingStatus[] = ['pending', 'confirmed', 'out_for_delivery', 'picked_up', 'returned', 'cancelled'];
