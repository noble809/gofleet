// GENERATED from src/types/domain.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
/**
 * Domain types shared by the UI, the demo data and (later) the Edge Functions.
 * Money is always integer minor units (pence / cents) + a currency code.
 *
 * Generated database types will live in src/types/supabase.ts
 * (`npx supabase gen types typescript --local`); the API layer maps rows to these.
 */

export type Lang = 'en' | 'fr';
export type Country = 'GB' | 'FR';
export type Currency = 'GBP' | 'EUR';

export type CarCategory = 'suv' | 'luxury' | 'electric' | 'van';
export type Transmission = 'automatic' | 'manual';
export type Fuel = 'petrol' | 'diesel' | 'hybrid' | 'electric';

export type PickupType = 'branch' | 'delivery';
export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'out_for_delivery'
  | 'picked_up'
  | 'returned'
  | 'cancelled';

/** Refund after a staff cancellation: due = owed, not yet made (Stripe failed); refunded = done. */
export type RefundStatus = 'due' | 'refunded';

export type ExtraKind = 'protection' | 'addon';
export type ExtraPricing = 'per_day' | 'per_booking';

export interface Money {
  /** Integer minor units (pence / cents). */
  amount: number;
  currency: Currency;
}

export interface Branch {
  id: string;
  /** 3-letter code used in booking references, e.g. GF-PAR-24817 */
  code: string;
  slug: string;
  name: string;
  country: Country;
  currency: Currency;
  timezone: string;
  addressLine: string;
  city: string;
  postcode: string;
  latitude: number;
  longitude: number;
  deliveryRadiusKm: number;
  /** Flat delivery fee in minor units of the branch currency. */
  deliveryFee: number;
  /** Local opening hours, "HH:MM" */
  opensAt: string;
  closesAt: string;
}

export interface Car {
  id: string;
  slug: string;
  branchId: string;
  make: string;
  model: string;
  year: number;
  category: CarCategory;
  seats: number;
  doors: number;
  luggage: number;
  transmission: Transmission;
  fuel: Fuel;
  /** Electric range in km, null for combustion cars. */
  rangeKm: number | null;
  /** Effective daily price (car override, else category price) in minor units. */
  dailyPrice: number;
  currency: Currency;
  photos: string[];
  descriptionEn: string;
  descriptionFr: string;
}

export interface CarListing extends Car {
  branch: Pick<Branch, 'id' | 'code' | 'slug' | 'name' | 'city' | 'country' | 'timezone'>;
}

export interface Extra {
  id: string;
  code: string;
  kind: ExtraKind;
  currency: Currency;
  /** Unit price in minor units. */
  price: number;
  pricing: ExtraPricing;
  nameEn: string;
  nameFr: string;
  descriptionEn: string;
  descriptionFr: string;
  /** Protection only: the excess the customer pays in minor units. */
  excess: number | null;
  maxQuantity: number;
  isRecommended: boolean;
  sortOrder: number;
}
