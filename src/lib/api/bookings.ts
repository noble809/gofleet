/**
 * Reading a booking back for the confirmation page.
 * - Own booking (signed-in or the guest's anonymous session): RLS lets them select it.
 * - Anyone else: reference + email through the find_booking() RPC.
 *   TODO(open-question #9): a signed email link may replace reference + email.
 */
import type { BookingStatus, CarCategory, Currency, Lang, PickupType, RefundStatus } from '@/types/domain';
import { supabase } from '../supabase';

export interface BookingView {
  reference: string;
  status: BookingStatus;
  pickupAt: Date;
  returnAt: Date;
  pickupType: PickupType;
  deliveryAddress: string | null;
  total: number;
  currency: Currency;
  locale: Lang;
  /** Known for the visitor's own booking (or the email they looked it up with). */
  contactEmail: string | null;
  car: { make: string; model: string; category: CarCategory };
  branch: { name: string; timezone: string };
  /** After a staff cancellation of a paid booking. */
  refundStatus: RefundStatus | null;
  refundedAt: Date | null;
}

/** PostgREST returns tstzrange as text: ["2026-12-11 10:00:00+00","2026-12-15 10:00:00+00") */
export function parseRange(range: string): { from: Date; to: Date } {
  const match = /^[[(]"?([^",]+)"?,"?([^",)\]]+)"?[)\]]$/.exec(range.trim());
  if (!match) throw new Error(`Unexpected range: ${range}`);
  const toIso = (s: string) => s.trim().replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
  return { from: new Date(toIso(match[1]!)), to: new Date(toIso(match[2]!)) };
}

interface OwnRow {
  reference: string;
  status: BookingStatus;
  period: string;
  pickup_type: PickupType;
  delivery_address: string | null;
  total_price: number;
  currency: Currency;
  locale: Lang;
  contact_email: string;
  refund_status: RefundStatus | null;
  refunded_at: string | null;
  cars: { make: string; model: string; category: CarCategory };
  branches: { name: string; timezone: string };
}

export async function fetchOwnBooking(reference: string): Promise<BookingView | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('bookings')
    .select(
      'reference, status, period, pickup_type, delivery_address, total_price, currency, locale, contact_email, refund_status, refunded_at, cars(make, model, category), branches(name, timezone)',
    )
    .eq('reference', reference.toUpperCase())
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as OwnRow;
  const { from, to } = parseRange(row.period);
  return {
    reference: row.reference,
    status: row.status,
    pickupAt: from,
    returnAt: to,
    pickupType: row.pickup_type,
    deliveryAddress: row.delivery_address,
    total: row.total_price,
    currency: row.currency,
    locale: row.locale,
    contactEmail: row.contact_email,
    car: row.cars,
    branch: row.branches,
    refundStatus: row.refund_status,
    refundedAt: row.refunded_at ? new Date(row.refunded_at) : null,
  };
}

interface FoundRow {
  reference: string;
  status: BookingStatus;
  pickup_at: string;
  return_at: string;
  pickup_type: PickupType;
  total_price: number;
  currency: Currency;
  locale: Lang;
  car_make: string;
  car_model: string;
  car_category: CarCategory;
  branch_name: string;
  branch_timezone: string;
  refund_status: RefundStatus | null;
  refunded_at: string | null;
}

export async function findBooking(reference: string, email: string): Promise<BookingView | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('find_booking', { p_reference: reference, p_email: email });
  if (error) throw error;
  const row = (data as FoundRow[])[0];
  if (!row) return null;
  return {
    reference: row.reference,
    status: row.status,
    pickupAt: new Date(row.pickup_at),
    returnAt: new Date(row.return_at),
    pickupType: row.pickup_type,
    deliveryAddress: null,
    total: row.total_price,
    currency: row.currency,
    locale: row.locale,
    contactEmail: email.trim(),
    car: { make: row.car_make, model: row.car_model, category: row.car_category },
    branch: { name: row.branch_name, timezone: row.branch_timezone },
    refundStatus: row.refund_status,
    refundedAt: row.refunded_at ? new Date(row.refunded_at) : null,
  };
}
