/**
 * create-checkout, minus the I/O. The Deno entry (../create-checkout/index.ts) wires
 * real Supabase + Stripe clients into CheckoutDeps; tests wire PGlite + a fake Stripe.
 *
 * Flow (CLAUDE.md "Payment flow"):
 *   validate request → load car + extras → recalculate price → place a pending hold
 *   (create_booking_hold, exclusion constraint is the final guard) → PaymentIntent
 *   with booking_id in metadata → return the client secret.
 * The booking is confirmed later, only by the verified Stripe webhook.
 */
import type { CheckoutErrorCode, CheckoutRequest, CheckoutResult, DriverInput } from './checkout-types.ts';
import { isWallTime, wallTimeToUtc } from './dates.ts';
import type { Currency, ExtraKind, ExtraPricing, Lang } from './domain.ts';
import { PricingError, quote, rentalDays, type PriceableExtra } from './pricing.ts';

export class CheckoutError extends Error {
  readonly status: number;
  readonly code: CheckoutErrorCode;
  readonly field?: string;

  constructor(status: number, code: CheckoutErrorCode, field?: string) {
    super(field ? `${code}: ${field}` : code);
    this.name = 'CheckoutError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

export interface CheckoutCar {
  id: string;
  dailyPrice: number;
  currency: Currency;
  timezone: string;
  deliveryFee: number;
  /** "HH:MM" */
  opensAt: string;
  closesAt: string;
}

export interface CheckoutExtra {
  id: string;
  code: string;
  kind: ExtraKind;
  price: number;
  pricing: ExtraPricing;
  currency: Currency;
  maxQuantity: number;
}

/** JSON argument of public.create_booking_hold(p jsonb). */
export interface HoldPayload {
  car_id: string;
  user_id: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  locale: Lang;
  pickup_at: string;
  return_at: string;
  pickup_type: 'branch' | 'delivery';
  delivery_address: string | null;
  days: number;
  daily_price: number;
  delivery_fee: number;
  total_price: number;
  currency: Currency;
  hold_minutes: number;
  extras: Array<{ extra_id: string; quantity: number; price_snapshot: number; line_total: number }>;
  drivers: Array<{
    is_primary: boolean;
    full_name: string;
    date_of_birth: string;
    licence_number: string;
    licence_country: string;
    licence_issued_on: string | null;
    licence_expiry: string;
    held_three_years: boolean;
    licence_front_path: string;
    licence_back_path: string;
  }>;
}

export interface CheckoutDeps {
  loadCar(carId: string): Promise<CheckoutCar | null>;
  loadExtras(currency: Currency): Promise<CheckoutExtra[]>;
  /** Must throw CheckoutError(409, 'car_unavailable') on an exclusion violation. */
  createHold(payload: HoldPayload): Promise<{ id: string; reference: string; holdExpiresAt: string }>;
  createPaymentIntent(args: {
    bookingId: string;
    reference: string;
    amount: number;
    currency: Currency;
    email: string;
    locale: Lang;
  }): Promise<{ id: string; clientSecret: string }>;
  attachPaymentIntent(bookingId: string, paymentIntentId: string): Promise<void>;
  releaseHold(bookingId: string): Promise<void>;
  /**
   * Cancel this user's earlier pending holds on the car (they're changing their booking).
   * Returns the replaced holds' PaymentIntent ids.
   */
  releaseOwnHolds(carId: string, userId: string): Promise<string[]>;
  /** Stop a replaced hold's payment at Stripe. Best effort. */
  cancelPaymentIntent(paymentIntentId: string): Promise<void>;
  now(): Date;
}

export const HOLD_MINUTES = 15;
const ADDITIONAL_DRIVER = 'additional_driver';

// ---------------------------------------------------------------------------
// Validation — the body is untrusted JSON.
// ---------------------------------------------------------------------------
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE = /^[a-z_]{1,40}$/;

type Json = Record<string, unknown>;

function fail(field: string): never {
  throw new CheckoutError(400, 'invalid_request', field);
}

function obj(value: unknown, field: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(field);
  return value as Json;
}

function str(value: unknown, field: string, { min = 1, max = 200 } = {}): string {
  if (typeof value !== 'string') fail(field);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) fail(field);
  return trimmed;
}

function optStr(value: unknown, field: string, max = 200): string | null {
  if (value === null || value === undefined || value === '') return null;
  return str(value, field, { max });
}

function isoDate(value: unknown, field: string): string {
  const s = str(value, field, { max: 10 });
  if (!ISO_DATE.test(s)) fail(field);
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) fail(field);
  return s;
}

function parseDriver(value: unknown, i: number): DriverInput {
  const d = obj(value, `drivers[${i}]`);
  const f = (name: string) => `drivers[${i}].${name}`;
  if (d.heldThreeYears !== true) fail(f('heldThreeYears'));
  const country = str(d.licenceCountry, f('licenceCountry'), { max: 2 }).toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) fail(f('licenceCountry'));
  return {
    isPrimary: d.isPrimary === true,
    fullName: str(d.fullName, f('fullName'), { max: 120 }),
    dateOfBirth: isoDate(d.dateOfBirth, f('dateOfBirth')),
    licenceNumber: str(d.licenceNumber, f('licenceNumber'), { min: 3, max: 40 }),
    licenceCountry: country,
    licenceIssuedOn: d.licenceIssuedOn ? isoDate(d.licenceIssuedOn, f('licenceIssuedOn')) : null,
    licenceExpiry: isoDate(d.licenceExpiry, f('licenceExpiry')),
    heldThreeYears: true,
    licenceFrontPath: str(d.licenceFrontPath, f('licenceFrontPath'), { max: 300 }),
    licenceBackPath: str(d.licenceBackPath, f('licenceBackPath'), { max: 300 }),
  };
}

export function parseCheckoutRequest(body: unknown): CheckoutRequest {
  const b = obj(body, 'body');
  const carId = str(b.carId, 'carId', { max: 36 });
  if (!UUID.test(carId)) fail('carId');

  const pickupType = b.pickupType === 'delivery' ? 'delivery' : b.pickupType === 'branch' ? 'branch' : fail('pickupType');
  const deliveryAddress = pickupType === 'delivery' ? str(b.deliveryAddress, 'deliveryAddress', { min: 5, max: 300 }) : null;

  if (!isWallTime(b.pickup)) fail('pickup');
  if (!isWallTime(b.return)) fail('return');

  const locale = b.locale === 'fr' ? 'fr' : b.locale === 'en' ? 'en' : fail('locale');

  let protection: string | null = null;
  if (b.protection !== null && b.protection !== undefined) {
    protection = str(b.protection, 'protection', { max: 40 });
    if (!CODE.test(protection)) fail('protection');
  }

  if (!Array.isArray(b.extras) || b.extras.length > 20) fail('extras');
  const extras = b.extras.map((value, i) => {
    const e = obj(value, `extras[${i}]`);
    const code = str(e.code, `extras[${i}].code`, { max: 40 });
    if (!CODE.test(code)) fail(`extras[${i}].code`);
    if (!Number.isInteger(e.quantity) || (e.quantity as number) < 0 || (e.quantity as number) > 10) {
      fail(`extras[${i}].quantity`);
    }
    return { code, quantity: e.quantity as number };
  });

  const c = obj(b.contact, 'contact');
  const email = str(c.email, 'contact.email', { max: 254 });
  if (!EMAIL.test(email)) fail('contact.email');
  const contact = {
    name: str(c.name, 'contact.name', { max: 120 }),
    email,
    phone: optStr(c.phone, 'contact.phone', 40),
  };

  if (!Array.isArray(b.drivers) || b.drivers.length < 1 || b.drivers.length > 3) fail('drivers');
  const drivers = b.drivers.map(parseDriver);

  return {
    carId,
    pickupType,
    deliveryAddress,
    pickup: b.pickup,
    return: b.return,
    locale,
    protection,
    extras,
    contact,
    drivers,
  };
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------
const clock = (wall: string) => wall.slice(11, 16);

export async function createCheckout(userId: string, body: unknown, deps: CheckoutDeps): Promise<CheckoutResult> {
  const req = parseCheckoutRequest(body);

  const car = await deps.loadCar(req.carId);
  if (!car) throw new CheckoutError(404, 'car_not_found');

  // Collection, return and delivery all happen within branch opening hours.
  for (const [field, wall] of [['pickup', req.pickup], ['return', req.return]] as const) {
    if (clock(wall) < car.opensAt || clock(wall) > car.closesAt) {
      throw new CheckoutError(400, 'outside_opening_hours', field);
    }
  }

  let days: number;
  try {
    days = rentalDays(req.pickup, req.return);
  } catch {
    throw new CheckoutError(400, 'invalid_dates');
  }
  const pickupAt = wallTimeToUtc(req.pickup, car.timezone);
  const returnAt = wallTimeToUtc(req.return, car.timezone);
  if (pickupAt.getTime() <= deps.now().getTime()) throw new CheckoutError(400, 'pickup_in_past');

  // Prices come from the database, in the car's own currency. Never from the client.
  const catalogue = new Map((await deps.loadExtras(car.currency)).map((e) => [e.code, e]));
  const priced = (e: CheckoutExtra): PriceableExtra => ({
    code: e.code,
    price: e.price,
    pricing: e.pricing,
    currency: e.currency,
    maxQuantity: e.maxQuantity,
  });

  let protection: CheckoutExtra | null = null;
  if (req.protection) {
    protection = catalogue.get(req.protection) ?? null;
    if (!protection || protection.kind !== 'protection') throw new CheckoutError(400, 'unknown_extra', 'protection');
  }

  const addons = req.extras
    .filter((e) => e.quantity > 0)
    .map(({ code, quantity }) => {
      const extra = catalogue.get(code);
      if (!extra || extra.kind !== 'addon') throw new CheckoutError(400, 'unknown_extra', code);
      return { extra, quantity };
    });

  // Every driver gives licence details: one main driver + one per "additional driver".
  const additional = addons.find((a) => a.extra.code === ADDITIONAL_DRIVER)?.quantity ?? 0;
  const primaries = req.drivers.filter((d) => d.isPrimary).length;
  if (primaries !== 1 || req.drivers.length !== 1 + additional) throw new CheckoutError(400, 'drivers_mismatch');

  const returnDate = req.return.slice(0, 10);
  req.drivers.forEach((d, i) => {
    if (d.licenceExpiry < returnDate) throw new CheckoutError(400, 'licence_expired', `drivers[${i}]`);
    for (const path of [d.licenceFrontPath, d.licenceBackPath]) {
      if (!path.startsWith(`${userId}/`)) throw new CheckoutError(400, 'invalid_request', `drivers[${i}].licence`);
    }
  });

  const deliveryFee = req.pickupType === 'delivery' ? car.deliveryFee : 0;
  let total: ReturnType<typeof quote>;
  try {
    total = quote({
      currency: car.currency,
      dailyPrice: car.dailyPrice,
      days,
      protection: protection ? priced(protection) : null,
      extras: addons.map(({ extra, quantity }) => ({ extra: priced(extra), quantity })),
      deliveryFee,
    });
  } catch (error) {
    if (error instanceof PricingError) throw new CheckoutError(400, 'invalid_request', error.message);
    throw error;
  }

  const lineTotal = (code: string) => total.lines.find((l) => l.code === code)!.total;
  const holdExtras = [
    ...(protection ? [{ extra: protection, quantity: 1 }] : []),
    ...addons,
  ].map(({ extra, quantity }) => ({
    extra_id: extra.id,
    quantity,
    price_snapshot: extra.price,
    line_total: lineTotal(extra.code),
  }));

  const replaced = await deps.releaseOwnHolds(car.id, userId);
  for (const id of replaced) {
    try {
      await deps.cancelPaymentIntent(id);
    } catch (error) {
      // The old hold is released either way; a payment that still arrives is refunded by the webhook.
      console.error('create-checkout: could not cancel a replaced PaymentIntent', id, error);
    }
  }
  const hold = await deps.createHold({
    car_id: car.id,
    user_id: userId,
    contact_name: req.contact.name,
    contact_email: req.contact.email,
    contact_phone: req.contact.phone,
    locale: req.locale,
    pickup_at: pickupAt.toISOString(),
    return_at: returnAt.toISOString(),
    pickup_type: req.pickupType,
    delivery_address: req.deliveryAddress,
    days,
    daily_price: car.dailyPrice,
    delivery_fee: deliveryFee,
    total_price: total.total,
    currency: car.currency,
    hold_minutes: HOLD_MINUTES,
    extras: holdExtras,
    drivers: req.drivers.map((d) => ({
      is_primary: d.isPrimary,
      full_name: d.fullName,
      date_of_birth: d.dateOfBirth,
      licence_number: d.licenceNumber,
      licence_country: d.licenceCountry,
      licence_issued_on: d.licenceIssuedOn,
      licence_expiry: d.licenceExpiry,
      held_three_years: d.heldThreeYears,
      licence_front_path: d.licenceFrontPath,
      licence_back_path: d.licenceBackPath,
    })),
  });

  let intent: { id: string; clientSecret: string };
  try {
    intent = await deps.createPaymentIntent({
      bookingId: hold.id,
      reference: hold.reference,
      amount: total.total,
      currency: car.currency,
      email: req.contact.email,
      locale: req.locale,
    });
    await deps.attachPaymentIntent(hold.id, intent.id);
  } catch (error) {
    // Don't keep the car blocked for a payment that can't happen.
    await deps.releaseHold(hold.id);
    console.error('payment setup failed', error);
    throw new CheckoutError(502, 'payment_unavailable');
  }

  return {
    bookingId: hold.id,
    reference: hold.reference,
    clientSecret: intent.clientSecret,
    holdExpiresAt: hold.holdExpiresAt,
    total: total.total,
    currency: car.currency,
  };
}
