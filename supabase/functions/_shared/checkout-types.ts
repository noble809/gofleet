// GENERATED from src/types/checkout.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
/**
 * Contract between the browser and the create-checkout Edge Function.
 * The browser sends WHAT the customer chose — never prices or totals.
 * The function loads prices itself, recalculates with lib/pricing.ts, and the
 * database re-checks the numbers again in create_booking_hold().
 */
import type { Currency, Lang, PickupType } from './domain.ts';

export interface DriverInput {
  isPrimary: boolean;
  fullName: string;
  /** "YYYY-MM-DD" */
  dateOfBirth: string;
  licenceNumber: string;
  /** ISO 3166-1 alpha-2, e.g. "GB" */
  licenceCountry: string;
  licenceIssuedOn: string | null;
  licenceExpiry: string;
  /** Required checkbox: licence held for 3+ years. */
  heldThreeYears: boolean;
  /** Paths in the private "licences" bucket, "<user id>/<file>". */
  licenceFrontPath: string;
  licenceBackPath: string;
}

export interface CheckoutRequest {
  carId: string;
  pickupType: PickupType;
  deliveryAddress: string | null;
  /** Wall-clock times at the car's branch, "YYYY-MM-DDTHH:MM". */
  pickup: string;
  return: string;
  locale: Lang;
  /** Protection extra code; null = Basic (included). */
  protection: string | null;
  extras: Array<{ code: string; quantity: number }>;
  contact: { name: string; email: string; phone: string | null };
  drivers: DriverInput[];
}

export interface CheckoutResult {
  bookingId: string;
  reference: string;
  clientSecret: string;
  holdExpiresAt: string;
  total: number;
  currency: Currency;
}

/** Error codes the function returns as { error: code, field? }. */
export type CheckoutErrorCode =
  | 'invalid_request'
  | 'unauthorized'
  | 'car_not_found'
  | 'car_unavailable'
  | 'outside_opening_hours'
  | 'pickup_in_past'
  | 'invalid_dates'
  | 'unknown_extra'
  | 'drivers_mismatch'
  | 'licence_expired'
  | 'invalid_booking'
  | 'payment_unavailable'
  | 'server_error';
