/** Staff/admin views of bookings, cars and maintenance (admin area, EN only). */
import type {
  BookingStatus,
  CarCategory,
  Currency,
  ExtraPricing,
  Fuel,
  Lang,
  PickupType,
  Transmission,
} from './domain';

export type Role = 'customer' | 'staff' | 'admin';
export type LicenceStatus = 'pending' | 'checked' | 'rejected';
/** due = owed after a staff cancellation but not yet made (Stripe failed); refunded = done. */
export type RefundStatus = 'due' | 'refunded';

export interface AdminBooking {
  id: string;
  reference: string;
  status: BookingStatus;
  carId: string;
  car: { make: string; model: string; category: CarCategory; slug: string };
  branch: { id: string; name: string; code: string; timezone: string };
  pickupAt: Date;
  returnAt: Date;
  pickupType: PickupType;
  deliveryAddress: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  days: number;
  dailyPrice: number;
  deliveryFee: number;
  total: number;
  currency: Currency;
  locale: Lang;
  licenceStatus: LicenceStatus;
  holdExpiresAt: Date | null;
  paidAt: Date | null;
  stripePaymentId: string | null;
  cancelledReason: string | null;
  refundStatus: RefundStatus | null;
  refundedAt: Date | null;
  createdAt: Date;
}

export interface AdminDriver {
  id: string;
  isPrimary: boolean;
  fullName: string;
  dateOfBirth: string;
  licenceNumber: string;
  licenceCountry: string;
  licenceIssuedOn: string | null;
  licenceExpiry: string;
  heldThreeYears: boolean;
  /** Private storage paths; null in demo mode. */
  licenceFrontPath: string | null;
  licenceBackPath: string | null;
}

export interface AdminBookingLine {
  code: string;
  /** English name from the extras table (the admin area is EN-only). */
  name: string;
  quantity: number;
  priceSnapshot: number;
  pricing: ExtraPricing;
  lineTotal: number;
}

export interface AdminBookingDetail extends AdminBooking {
  drivers: AdminDriver[];
  extras: AdminBookingLine[];
}

export interface AdminCar {
  id: string;
  slug: string;
  branchId: string;
  branchName: string;
  currency: Currency;
  make: string;
  model: string;
  year: number;
  category: CarCategory;
  seats: number;
  doors: number;
  luggage: number;
  transmission: Transmission;
  fuel: Fuel;
  rangeKm: number | null;
  /** Per-car override; null = category price. */
  dailyPriceOverride: number | null;
  /** What customers pay per day (override or category price). */
  dailyPrice: number;
  descriptionEn: string;
  descriptionFr: string;
  isActive: boolean;
}

export type AdminCarInput = Omit<AdminCar, 'id' | 'branchName' | 'currency' | 'dailyPrice'>;

export interface MaintenanceBlock {
  id: string;
  carId: string;
  from: Date;
  to: Date;
  reason: string;
}

export type CategoryPrices = Record<Currency, Record<CarCategory, number>>;
