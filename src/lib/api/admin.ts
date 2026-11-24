/**
 * Admin data access (staff + admin). RLS decides what each role may read or change;
 * the UI only hides what a role can't do. In demo mode the same API runs on an
 * in-memory store (adminDemo.ts) so the admin area can be explored without Supabase.
 */
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminBooking,
  AdminBookingDetail,
  AdminCar,
  AdminCarInput,
  CategoryPrices,
  LicenceStatus,
  MaintenanceBlock,
  RefundStatus,
  Role,
} from '@/types/admin';
import type { Branch, BookingStatus, CarCategory, Currency, Lang, PickupType } from '@/types/domain';
import { supabase } from '../supabase';
import { parseRange } from './bookings';
import { demoAdminApi } from './adminDemo';
import { AdminError } from './adminErrors';
import { mapBranch, type BranchRow } from './mappers';


export { AdminError, type AdminErrorCode } from './adminErrors';

export interface Range {
  from: Date;
  to: Date;
}

export interface AdminApi {
  readonly demo: boolean;
  role(): Promise<Role>;
  bookings(range: Range): Promise<AdminBooking[]>;
  booking(reference: string): Promise<AdminBookingDetail | null>;
  /** Forward moves (picked up, returned…). Cancelling goes through cancelBooking(). */
  setStatus(id: string, status: BookingStatus): Promise<void>;
  /**
   * Cancel; a paid booking is refunded in full (server-side, Stripe). Calling it again on a
   * cancelled booking whose refund is still due retries the refund.
   */
  cancelBooking(id: string): Promise<void>;
  setLicenceStatus(id: string, status: LicenceStatus): Promise<void>;
  /** Short-lived signed URL for a private licence photo (staff only). */
  licencePhotoUrl(path: string): Promise<string | null>;
  cars(): Promise<AdminCar[]>;
  saveCar(input: AdminCarInput, id?: string): Promise<void>;
  maintenance(range: Range): Promise<MaintenanceBlock[]>;
  addMaintenance(input: { carId: string; from: Date; to: Date; reason: string }): Promise<void>;
  deleteMaintenance(id: string): Promise<void>;
  branches(): Promise<Branch[]>;
  categoryPrices(): Promise<CategoryPrices>;
  saveCategoryPrices(prices: CategoryPrices): Promise<void>;
  saveDeliveryFee(branchId: string, fee: number): Promise<void>;
}

/** Postgres error → admin error. 23P01 = overlap (exclusion constraint / guard trigger). */
function fail(error: { code?: string; message?: string }): never {
  if (error.code === '23P01') throw new AdminError('conflict', error.message);
  if (error.code === '42501') throw new AdminError('forbidden', error.message);
  if (error.code === '22023' || error.code === '23514' || error.code === '23505') throw new AdminError('invalid', error.message);
  throw new AdminError('generic', error.message);
}

interface BookingRow {
  id: string;
  reference: string;
  status: BookingStatus;
  car_id: string;
  period: string;
  pickup_type: PickupType;
  delivery_address: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  days: number;
  daily_price: number;
  delivery_fee: number;
  total_price: number;
  currency: Currency;
  locale: Lang;
  licence_status: LicenceStatus;
  hold_expires_at: string | null;
  paid_at: string | null;
  stripe_payment_id: string | null;
  cancelled_reason: string | null;
  refund_status: RefundStatus | null;
  refunded_at: string | null;
  created_at: string;
  cars: { make: string; model: string; category: CarCategory; slug: string };
  branches: { id: string; name: string; code: string; timezone: string };
}

const BOOKING_COLUMNS =
  'id, reference, status, car_id, period, pickup_type, delivery_address, contact_name, contact_email, contact_phone, days, daily_price, delivery_fee, total_price, currency, locale, licence_status, hold_expires_at, paid_at, stripe_payment_id, cancelled_reason, refund_status, refunded_at, created_at, cars(make, model, category, slug), branches(id, name, code, timezone)';

function mapBooking(r: BookingRow): AdminBooking {
  const { from, to } = parseRange(r.period);
  const date = (s: string | null) => (s ? new Date(s) : null);
  return {
    id: r.id,
    reference: r.reference,
    status: r.status,
    carId: r.car_id,
    car: r.cars,
    branch: r.branches,
    pickupAt: from,
    returnAt: to,
    pickupType: r.pickup_type,
    deliveryAddress: r.delivery_address,
    contactName: r.contact_name,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    days: r.days,
    dailyPrice: r.daily_price,
    deliveryFee: r.delivery_fee,
    total: r.total_price,
    currency: r.currency,
    locale: r.locale,
    licenceStatus: r.licence_status,
    holdExpiresAt: date(r.hold_expires_at),
    paidAt: date(r.paid_at),
    stripePaymentId: r.stripe_payment_id,
    cancelledReason: r.cancelled_reason,
    refundStatus: r.refund_status,
    refundedAt: r.refunded_at ? new Date(r.refunded_at) : null,
    createdAt: new Date(r.created_at),
  };
}

const rangeLiteral = ({ from, to }: Range) => `[${from.toISOString()},${to.toISOString()})`;

function supabaseAdminApi(db: SupabaseClient): AdminApi {
  return {
    demo: false,

    async role() {
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return 'customer';
      const { data, error } = await db.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
      if (error) fail(error);
      return (data?.role as Role | undefined) ?? 'customer';
    },

    async bookings(range) {
      const { data, error } = await db.from('bookings').select(BOOKING_COLUMNS).overlaps('period', rangeLiteral(range)).order('period');
      if (error) fail(error);
      return (data as unknown as BookingRow[]).map(mapBooking);
    },

    async booking(reference) {
      const { data, error } = await db
        .from('bookings')
        .select(
          `${BOOKING_COLUMNS}, drivers(id, is_primary, full_name, date_of_birth, licence_number, licence_country, licence_issued_on, licence_expiry, held_three_years, licence_front_path, licence_back_path), booking_extras(code, quantity, price_snapshot, pricing, line_total, extras(name_en))`,
        )
        .eq('reference', reference.toUpperCase())
        .maybeSingle();
      if (error) fail(error);
      if (!data) return null;
      const row = data as unknown as BookingRow & {
        drivers: Array<Record<string, string | boolean | null>>;
        booking_extras: Array<{
          code: string;
          quantity: number;
          price_snapshot: number;
          pricing: 'per_day' | 'per_booking';
          line_total: number;
          extras: { name_en: string } | null;
        }>;
      };
      return {
        ...mapBooking(row),
        drivers: row.drivers
          .map((d) => ({
            id: d.id as string,
            isPrimary: d.is_primary as boolean,
            fullName: d.full_name as string,
            dateOfBirth: d.date_of_birth as string,
            licenceNumber: d.licence_number as string,
            licenceCountry: d.licence_country as string,
            licenceIssuedOn: d.licence_issued_on as string | null,
            licenceExpiry: d.licence_expiry as string,
            heldThreeYears: d.held_three_years as boolean,
            licenceFrontPath: d.licence_front_path as string | null,
            licenceBackPath: d.licence_back_path as string | null,
          }))
          .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
        extras: row.booking_extras.map((e) => ({
          code: e.code,
          name: e.extras?.name_en ?? e.code,
          quantity: e.quantity,
          priceSnapshot: e.price_snapshot,
          pricing: e.pricing,
          lineTotal: e.line_total,
        })),
      };
    },

    async setStatus(id, status) {
      if (status === 'cancelled') return this.cancelBooking(id);
      const { error } = await db.from('bookings').update({ status }).eq('id', id);
      if (error) fail(error);
    },

    async cancelBooking(id) {
      // TODO(open-question #6): a paid booking is refunded in full (cancel-booking Edge Function).
      const { error } = await db.functions.invoke('cancel-booking', { body: { bookingId: id } });
      if (!error) return;
      const code = error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => ({}))) as { error?: string }).error : undefined;
      if (code === 'refund_failed') throw new AdminError('refund');
      if (code === 'forbidden' || code === 'unauthorized') throw new AdminError('forbidden');
      if (code === 'not_cancellable' || code === 'not_found' || code === 'invalid_request') throw new AdminError('invalid');
      throw new AdminError('generic', error.message);
    },

    async setLicenceStatus(id, status) {
      const { error } = await db.from('bookings').update({ licence_status: status }).eq('id', id);
      if (error) fail(error);
    },

    async licencePhotoUrl(path) {
      const { data, error } = await db.storage.from('licences').createSignedUrl(path, 300);
      if (error) return null;
      return data.signedUrl;
    },

    async cars() {
      const { data, error } = await db.from('car_listings').select('*').order('country').order('branch_name').order('make');
      if (error) fail(error);
      const { data: raw, error: rawError } = await db.from('cars').select('id, daily_price');
      if (rawError) fail(rawError);
      const overrides = new Map((raw as Array<{ id: string; daily_price: number | null }>).map((c) => [c.id, c.daily_price]));
      return (data as Array<Record<string, unknown>>).map((c) => ({
        id: c.id as string,
        slug: c.slug as string,
        branchId: c.branch_id as string,
        branchName: c.branch_name as string,
        currency: c.currency as Currency,
        make: c.make as string,
        model: c.model as string,
        year: c.year as number,
        category: c.category as CarCategory,
        seats: c.seats as number,
        doors: c.doors as number,
        luggage: c.luggage as number,
        transmission: c.transmission as AdminCar['transmission'],
        fuel: c.fuel as AdminCar['fuel'],
        rangeKm: c.range_km as number | null,
        dailyPriceOverride: overrides.get(c.id as string) ?? null,
        dailyPrice: c.daily_price as number,
        descriptionEn: c.description_en as string,
        descriptionFr: c.description_fr as string,
        isActive: c.is_active as boolean,
      }));
    },

    async saveCar(input, id) {
      const row = {
        slug: input.slug,
        branch_id: input.branchId,
        make: input.make,
        model: input.model,
        year: input.year,
        category: input.category,
        seats: input.seats,
        doors: input.doors,
        luggage: input.luggage,
        transmission: input.transmission,
        fuel: input.fuel,
        range_km: input.fuel === 'electric' ? input.rangeKm : null,
        daily_price: input.dailyPriceOverride,
        description_en: input.descriptionEn,
        description_fr: input.descriptionFr,
        is_active: input.isActive,
      };
      const { error } = id ? await db.from('cars').update(row).eq('id', id) : await db.from('cars').insert(row);
      if (error) fail(error);
    },

    async maintenance(range) {
      const { data, error } = await db
        .from('maintenance_blocks')
        .select('id, car_id, period, reason')
        .overlaps('period', rangeLiteral(range));
      if (error) fail(error);
      return (data as Array<{ id: string; car_id: string; period: string; reason: string }>).map((m) => ({
        id: m.id,
        carId: m.car_id,
        ...parseRange(m.period),
        reason: m.reason,
      }));
    },

    async addMaintenance({ carId, from, to, reason }) {
      const { data: auth } = await db.auth.getUser();
      const { error } = await db
        .from('maintenance_blocks')
        .insert({ car_id: carId, period: rangeLiteral({ from, to }), reason, created_by: auth.user?.id ?? null });
      if (error) fail(error);
    },

    async deleteMaintenance(id) {
      const { error } = await db.from('maintenance_blocks').delete().eq('id', id);
      if (error) fail(error);
    },

    async branches() {
      const { data, error } = await db.from('branches').select('*').order('country', { ascending: false }).order('name');
      if (error) fail(error);
      return (data as BranchRow[]).map(mapBranch);
    },

    async categoryPrices() {
      const { data, error } = await db.from('category_prices').select('category, currency, daily_price');
      if (error) fail(error);
      const prices = { GBP: {}, EUR: {} } as CategoryPrices;
      for (const r of data as Array<{ category: CarCategory; currency: Currency; daily_price: number }>) {
        prices[r.currency][r.category] = r.daily_price;
      }
      return prices;
    },

    async saveCategoryPrices(prices) {
      const rows = (Object.keys(prices) as Currency[]).flatMap((currency) =>
        (Object.keys(prices[currency]) as CarCategory[]).map((category) => ({
          category,
          currency,
          daily_price: prices[currency][category],
        })),
      );
      const { error } = await db.from('category_prices').upsert(rows);
      if (error) fail(error);
    },

    async saveDeliveryFee(branchId, fee) {
      const { error } = await db.from('branches').update({ delivery_fee: fee }).eq('id', branchId);
      if (error) fail(error);
    },
  };
}

export const adminApi: AdminApi = supabase ? supabaseAdminApi(supabase) : demoAdminApi;
