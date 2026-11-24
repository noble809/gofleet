// @vitest-environment node
/**
 * The payment flow end to end, minus the network: the real create-checkout and
 * stripe-webhook logic (supabase/functions/_shared) against the real migrations in
 * PGlite, with a fake Stripe. Covers CLAUDE.md "Payment flow" steps 1–5.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CheckoutError,
  createCheckout,
  parseCheckoutRequest,
  type CheckoutDeps,
} from '../../supabase/functions/_shared/checkout.ts';
import type { Currency } from '../../supabase/functions/_shared/domain.ts';
import { cancellationEmail, confirmationEmail } from '../../supabase/functions/_shared/email.ts';
import { CancelError, cancelBooking, type CancelDeps } from '../../supabase/functions/_shared/cancel.ts';
import { isAuthorized, releaseExpiredHolds, type HoldReleaseDeps } from '../../supabase/functions/_shared/holds.ts';
import { handleStripeEvent, type StripeEventLike, type WebhookDeps } from '../../supabase/functions/_shared/webhook.ts';
import { as, createTestDb, createUser, SEED } from './harness';

const YEAR = new Date().getUTCFullYear() + 2;
const wall = (day: number, time = '10:00') => `${YEAR}-01-${String(day).padStart(2, '0')}T${time}`;

let db: PGlite;
let guest: string;
let other: string;
let staff: string;

// ---------------------------------------------------------------------------
// Fake Stripe
// ---------------------------------------------------------------------------
interface FakeIntent {
  id: string;
  amount: number;
  currency: string;
  metadata: Record<string, string>;
}
const stripe = {
  intents: new Map<string, FakeIntent>(),
  refunds: new Set<string>(),
  failNext: false,
  /** PaymentIntent status; absent = still waiting for the customer. */
  status: new Map<string, string>(),
  /** Intents whose cancel call fails (network, outage). */
  cancelFails: new Set<string>(),
  /** Staff-cancellation refunds by idempotency key → refund id (a replayed key returns the same refund). */
  staffRefunds: new Map<string, string>(),
  refundFails: false,
  reset() {
    this.intents.clear();
    this.refunds.clear();
    this.failNext = false;
    this.status.clear();
    this.cancelFails.clear();
    this.staffRefunds.clear();
    this.refundFails = false;
  },
};

function succeededEvent(intent: FakeIntent, overrides: Partial<StripeEventLike['data']['object']> = {}, eventId?: string): StripeEventLike {
  return {
    id: eventId ?? `evt_${Math.random().toString(36).slice(2)}`,
    type: 'payment_intent.succeeded',
    data: { object: { ...intent, amount_received: intent.amount, latest_charge: `ch_${intent.id}`, ...overrides } },
  };
}

// ---------------------------------------------------------------------------
// Deps backed by PGlite, mirroring the Supabase implementations in the Deno entries
// ---------------------------------------------------------------------------
async function asService<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec('set role service_role');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}

const checkoutDeps: CheckoutDeps = {
  async loadCar(carId) {
    const { rows } = await db.query<{
      id: string;
      daily_price: number;
      currency: Currency;
      timezone: string;
      delivery_fee: number;
      opens_at: string;
      closes_at: string;
    }>(
      `select l.id, l.daily_price, l.currency, l.timezone, b.delivery_fee,
              to_char(b.opens_at, 'HH24:MI') as opens_at, to_char(b.closes_at, 'HH24:MI') as closes_at
       from public.car_listings l join public.branches b on b.id = l.branch_id
       where l.id = $1 and l.is_active`,
      [carId],
    );
    const r = rows[0];
    return r
      ? { id: r.id, dailyPrice: r.daily_price, currency: r.currency, timezone: r.timezone, deliveryFee: r.delivery_fee, opensAt: r.opens_at, closesAt: r.closes_at }
      : null;
  },
  async loadExtras(currency) {
    const { rows } = await db.query<{
      id: string;
      code: string;
      kind: 'protection' | 'addon';
      price: number;
      pricing: 'per_day' | 'per_booking';
      currency: Currency;
      max_quantity: number;
    }>(`select id, code, kind, price, pricing, currency, max_quantity from public.extras where currency = $1 and is_active`, [currency]);
    return rows.map((e) => ({ ...e, maxQuantity: e.max_quantity }));
  },
  async createHold(payload) {
    try {
      const { rows } = await asService(() =>
        db.query<{ id: string; reference: string; hold_expires_at: Date }>(
          `select id, reference, hold_expires_at from public.create_booking_hold($1::jsonb)`,
          [payload],
        ),
      );
      const r = rows[0]!;
      return { id: r.id, reference: r.reference, holdExpiresAt: new Date(r.hold_expires_at).toISOString() };
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23P01') throw new CheckoutError(409, 'car_unavailable');
      if (code === '22023') throw new CheckoutError(400, 'invalid_booking');
      throw error;
    }
  },
  async createPaymentIntent({ bookingId, reference, amount, currency }) {
    if (stripe.failNext) throw new Error('Stripe is down');
    const id = `pi_${stripe.intents.size + 1}_${bookingId.slice(0, 8)}`;
    stripe.intents.set(id, { id, amount, currency: currency.toLowerCase(), metadata: { booking_id: bookingId, reference } });
    return { id, clientSecret: `${id}_secret_test` };
  },
  async attachPaymentIntent(bookingId, paymentIntentId) {
    await db.query(`update public.bookings set stripe_payment_intent_id = $2 where id = $1`, [bookingId, paymentIntentId]);
  },
  async releaseHold(bookingId) {
    await db.query(
      `update public.bookings set status = 'cancelled', cancelled_reason = 'payment_setup_failed' where id = $1 and status = 'pending'`,
      [bookingId],
    );
  },
  async releaseOwnHolds(carId, userId) {
    const { rows } = await asService(() => db.query<{ pi: string }>(`select public.release_own_holds($1, $2) as pi`, [carId, userId]));
    return rows.map((r) => r.pi);
  },
  async cancelPaymentIntent(id) {
    stripe.status.set(id, 'canceled');
  },
  now: () => new Date(),
};

const confirmedEmails: string[] = [];
const cancellationEmails: string[] = [];
const webhookDeps: WebhookDeps = {
  async isProcessed(id) {
    return (await db.query(`select 1 from public.stripe_events where id = $1`, [id])).rows.length > 0;
  },
  async markProcessed(id, type) {
    await db.query(`insert into public.stripe_events (id, type) values ($1, $2) on conflict do nothing`, [id, type]);
  },
  async getBooking(id) {
    const { rows } = await db.query<{ id: string; status: never; total_price: number; currency: Currency; stripe_payment_intent_id: string | null }>(
      `select id, status, total_price, currency, stripe_payment_intent_id from public.bookings where id = $1`,
      [id],
    );
    const r = rows[0];
    return r ? { id: r.id, status: r.status, totalPrice: r.total_price, currency: r.currency, paymentIntentId: r.stripe_payment_intent_id } : null;
  },
  async confirmBooking(id, { paymentIntentId, chargeId }) {
    const { rows } = await asService(() =>
      db.query(
        `update public.bookings set status = 'confirmed', paid_at = now(), stripe_payment_id = $3
         where id = $1 and status = 'pending' and stripe_payment_intent_id = $2 returning id`,
        [id, paymentIntentId, chargeId],
      ),
    );
    return rows.length > 0;
  },
  async cancelBooking(id, reason) {
    const { rows } = await asService(() =>
      db.query(`update public.bookings set status = 'cancelled', cancelled_reason = $2 where id = $1 and status = 'pending' returning id`, [id, reason]),
    );
    return rows.length > 0;
  },
  async refund(paymentIntentId) {
    stripe.refunds.add(paymentIntentId); // a Set, like Stripe's idempotency key
  },
  async onConfirmed(id) {
    confirmedEmails.push(id);
  },
};

const holdDeps: HoldReleaseDeps = {
  async expiredHolds(limit) {
    const { rows } = await asService(() =>
      db.query<{ id: string; stripe_payment_intent_id: string | null }>(
        `select id, stripe_payment_intent_id from public.bookings
         where status = 'pending' and hold_expires_at <= now() order by hold_expires_at limit $1`,
        [limit],
      ),
    );
    return rows.map((r) => ({ id: r.id, paymentIntentId: r.stripe_payment_intent_id }));
  },
  async cancelPaymentIntent(id) {
    if (stripe.cancelFails.has(id)) throw new Error('Stripe is down');
    const current = stripe.status.get(id);
    // Like Stripe: a paid or processing intent can't be cancelled; report where it stands.
    if (current === 'succeeded' || current === 'processing' || current === 'canceled') return current;
    stripe.status.set(id, 'canceled');
    return 'canceled';
  },
  async releaseHold(id) {
    const { rows } = await asService(() => db.query<{ ok: boolean }>(`select public.release_hold_if_expired($1) as ok`, [id]));
    return rows[0]!.ok;
  },
};

const cancelDeps: CancelDeps = {
  async cancel(bookingId, staffId) {
    const { rows } = await asService(() =>
      db.query<{ refund_due: boolean; paid: boolean; payment_intent_id: string | null }>(
        `select * from public.staff_cancel_booking($1, $2)`,
        [bookingId, staffId],
      ),
    );
    const r = rows[0]!;
    return { refundDue: r.refund_due, paid: r.paid, paymentIntentId: r.payment_intent_id };
  },
  async refund(bookingId) {
    if (stripe.refundFails) throw new Error('Stripe is down');
    const key = `staff-cancel-${bookingId}`;
    if (!stripe.staffRefunds.has(key)) stripe.staffRefunds.set(key, `re_${stripe.staffRefunds.size + 1}`);
    return stripe.staffRefunds.get(key)!;
  },
  async markRefunded(bookingId, refundId) {
    const { rows } = await asService(() => db.query<{ ok: boolean }>(`select public.mark_booking_refunded($1, $2) as ok`, [bookingId, refundId]));
    return rows[0]!.ok;
  },
  async onRefunded(bookingId) {
    cancellationEmails.push(bookingId);
  },
  async cancelPaymentIntent(id) {
    if (stripe.cancelFails.has(id)) throw new Error('Stripe is down');
    stripe.status.set(id, 'canceled');
  },
};

const expire = (bookingId: string) =>
  db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [bookingId]);
const intentOf = async (bookingId: string) =>
  (await db.query<{ pi: string }>(`select stripe_payment_intent_id as pi from public.bookings where id = $1`, [bookingId])).rows[0]!.pi;

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------
function request(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    carId: SEED.carRangeRoverLondon,
    pickupType: 'branch',
    deliveryAddress: null,
    pickup: wall(10),
    return: wall(14),
    locale: 'en',
    protection: 'protection_full',
    extras: [{ code: 'child_seat', quantity: 1 }],
    contact: { name: 'Ada Lovelace', email: 'ada@example.com', phone: '+44 20 7946 0000' },
    drivers: [
      {
        isPrimary: true,
        fullName: 'Ada Lovelace',
        dateOfBirth: '1990-12-10',
        licenceNumber: 'LOVEL912100A99AB',
        licenceCountry: 'GB',
        licenceIssuedOn: '2012-01-01',
        licenceExpiry: `${YEAR + 5}-01-01`,
        heldThreeYears: true,
        licenceFrontPath: `${userId}/front.jpg`,
        licenceBackPath: `${userId}/back.jpg`,
      },
    ],
    ...overrides,
  };
}

async function bookingRow(id: string) {
  const { rows } = await db.query<{ status: string; total_price: number; currency: string; paid_at: Date | null; stripe_payment_id: string | null; cancelled_reason: string | null }>(
    `select status, total_price, currency, paid_at, stripe_payment_id, cancelled_reason from public.bookings where id = $1`,
    [id],
  );
  return rows[0]!;
}

async function expectCheckoutError(promise: Promise<unknown>, status: number, code: string) {
  const error = await promise.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(CheckoutError);
  expect(error).toMatchObject({ status, code });
}

beforeAll(async () => {
  db = await createTestDb();
  guest = await createUser(db, { anonymous: true });
  other = await createUser(db, { email: 'grace@example.com' });
  staff = await createUser(db, { email: 'staff@gofleet.test', role: 'staff' });
}, 60_000);

beforeEach(async () => {
  stripe.reset();
  confirmedEmails.length = 0;
  cancellationEmails.length = 0;
  await db.exec(`delete from public.bookings; delete from public.stripe_events;`);
});

describe('create-checkout', () => {
  it('prices the design sample server-side (£700), holds the car and creates a PaymentIntent', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    expect(result).toMatchObject({ total: 700_00, currency: 'GBP' });
    expect(result.reference).toMatch(/^GF-LON-\d{5}$/);
    expect(result.clientSecret).toMatch(/_secret_/);

    const intent = [...stripe.intents.values()][0]!;
    expect(intent).toMatchObject({ amount: 700_00, currency: 'gbp', metadata: { booking_id: result.bookingId } });

    const row = await bookingRow(result.bookingId);
    expect(row).toMatchObject({ status: 'pending', total_price: 700_00, currency: 'GBP', paid_at: null });
  });

  it('charges 816 € for the French sample, in euros', async () => {
    const result = await createCheckout(
      guest,
      request(guest, { carId: SEED.carRangeRoverParis, locale: 'fr' }),
      checkoutDeps,
    );
    expect(result).toMatchObject({ total: 816_00, currency: 'EUR' });
    expect(result.reference).toMatch(/^GF-PAR-/);
  });

  it('ignores any price or total the client sends', async () => {
    const result = await createCheckout(guest, { ...request(guest), total: 1, dailyPrice: 1 }, checkoutDeps);
    expect(result.total).toBe(700_00);
  });

  it('adds the branch delivery fee for delivery', async () => {
    const result = await createCheckout(
      guest,
      request(guest, { pickupType: 'delivery', deliveryAddress: '1 Example Street, London N1 9GU' }),
      checkoutDeps,
    );
    expect(result.total).toBe(700_00 + 25_00);
  });

  it('rejects an overlapping booking with 409 and creates no payment for it', async () => {
    await createCheckout(guest, request(guest), checkoutDeps);
    await expectCheckoutError(
      createCheckout(other, request(other, { pickup: wall(12), return: wall(16) }), checkoutDeps),
      409,
      'car_unavailable',
    );
    expect(stripe.intents.size).toBe(1);
  });

  it.each([
    ['unknown extra', { extras: [{ code: 'jetpack', quantity: 1 }] }, 400, 'unknown_extra'],
    ['protection used as an add-on', { extras: [{ code: 'protection_full', quantity: 1 }] }, 400, 'unknown_extra'],
    ['too many sat navs', { extras: [{ code: 'sat_nav', quantity: 2 }] }, 400, 'invalid_request'],
    ['before opening', { pickup: wall(10, '06:00') }, 400, 'outside_opening_hours'],
    ['after closing', { return: wall(14, '22:30') }, 400, 'outside_opening_hours'],
    ['return before pick-up', { pickup: wall(14), return: wall(10) }, 400, 'invalid_dates'],
    ['pick-up in the past', { pickup: '2020-01-10T10:00', return: '2020-01-14T10:00' }, 400, 'pickup_in_past'],
    ['unknown car', { carId: '20000000-0000-4000-8000-000000000999' }, 404, 'car_not_found'],
    ['additional driver without their licence', { extras: [{ code: 'additional_driver', quantity: 1 }] }, 400, 'drivers_mismatch'],
  ] as const)('rejects %s', async (_label, overrides, status, code) => {
    await expectCheckoutError(createCheckout(guest, request(guest, overrides), checkoutDeps), status, code);
    expect(stripe.intents.size).toBe(0);
  });

  it('rejects a licence that expires before the return date', async () => {
    const body = request(guest);
    body.drivers[0]!.licenceExpiry = `${YEAR}-01-12`;
    await expectCheckoutError(createCheckout(guest, body, checkoutDeps), 400, 'licence_expired');
  });

  it("rejects licence photos from another user's folder", async () => {
    const body = request(guest);
    body.drivers[0]!.licenceFrontPath = `${other}/front.jpg`;
    await expectCheckoutError(createCheckout(guest, body, checkoutDeps), 400, 'invalid_request');
  });

  it("lets a customer change their booking without colliding with their own hold", async () => {
    const first = await createCheckout(guest, request(guest), checkoutDeps);
    const second = await createCheckout(guest, request(guest, { extras: [] }), checkoutDeps);
    expect(second.total).toBe(4 * 145_00 + 4 * 24_00);
    expect(await bookingRow(first.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'replaced' });
    // …but never someone else's hold.
    await expectCheckoutError(createCheckout(other, request(other), checkoutDeps), 409, 'car_unavailable');
  });

  it('releases the hold when the PaymentIntent cannot be created', async () => {
    stripe.failNext = true;
    await expectCheckoutError(createCheckout(guest, request(guest), checkoutDeps), 502, 'payment_unavailable');
    const { rows } = await db.query<{ status: string }>(`select status from public.bookings`);
    expect(rows).toEqual([{ status: 'cancelled' }]);
    stripe.failNext = false;
    await expect(createCheckout(other, request(other), checkoutDeps)).resolves.toMatchObject({ total: 700_00 });
  });
});

describe('request validation', () => {
  it.each([
    ['not an object', 'nope', 'body'],
    ['bad car id', { carId: 'abc' }, 'carId'],
    ['bad email', { contact: { name: 'A', email: 'not-an-email' } }, 'contact.email'],
    ['no drivers', { drivers: [] }, 'drivers'],
    ['bad wall time', { pickup: '11/12/2026 10:00' }, 'pickup'],
    ['delivery without address', { pickupType: 'delivery', deliveryAddress: '' }, 'deliveryAddress'],
  ])('rejects %s', (_label, overrides, field) => {
    const body = typeof overrides === 'string' ? overrides : { ...request(guest), ...overrides };
    expect(() => parseCheckoutRequest(body)).toThrow(expect.objectContaining({ code: 'invalid_request', field }));
  });

  it('requires the 3-year licence checkbox', () => {
    const body = request(guest);
    body.drivers[0]!.heldThreeYears = false;
    expect(() => parseCheckoutRequest(body)).toThrow(expect.objectContaining({ field: 'drivers[0].heldThreeYears' }));
  });
});

describe('stripe-webhook', () => {
  it('confirms the booking on payment success — and only once', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const intent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    const event = succeededEvent(intent);

    expect(await handleStripeEvent(event, webhookDeps)).toBe('confirmed');
    const row = await bookingRow(result.bookingId);
    expect(row.status).toBe('confirmed');
    expect(row.paid_at).not.toBeNull();
    expect(row.stripe_payment_id).toBe(`ch_${intent.id}`);
    expect(confirmedEmails).toEqual([result.bookingId]);

    // Same event redelivered, then a second event for the same payment.
    expect(await handleStripeEvent(event, webhookDeps)).toBe('duplicate');
    expect(await handleStripeEvent(succeededEvent(intent), webhookDeps)).toBe('already_confirmed');
    expect(confirmedEmails).toHaveLength(1);
    expect(stripe.refunds.size).toBe(0);
  });

  it('refunds a payment that arrives after the hold expired and the car was re-booked', async () => {
    const first = await createCheckout(guest, request(guest), checkoutDeps);
    const firstIntent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [first.bookingId]);

    const second = await createCheckout(other, request(other), checkoutDeps);
    expect((await bookingRow(first.bookingId)).status).toBe('cancelled');

    expect(await handleStripeEvent(succeededEvent(firstIntent), webhookDeps)).toBe('refunded');
    expect(stripe.refunds.has(firstIntent.id)).toBe(true);
    expect((await bookingRow(first.bookingId)).status).toBe('cancelled');
    expect((await bookingRow(second.bookingId)).status).toBe('pending');
  });

  it('refunds and cancels when the amount paid does not match the booking', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const intent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    expect(await handleStripeEvent(succeededEvent(intent, { amount_received: 1_00 }), webhookDeps)).toBe('refunded');
    expect(await bookingRow(result.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'amount_mismatch' });
  });

  it('refunds a payment whose booking id is unknown', async () => {
    const fake = { id: 'pi_ghost', amount: 100, currency: 'gbp', metadata: { booking_id: '00000000-0000-4000-8000-000000000000' } };
    expect(await handleStripeEvent(succeededEvent(fake), webhookDeps)).toBe('refunded');
  });

  it('releases the hold when the PaymentIntent is cancelled', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const intent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    const event: StripeEventLike = { id: 'evt_cancel', type: 'payment_intent.canceled', data: { object: intent } };
    expect(await handleStripeEvent(event, webhookDeps)).toBe('cancelled');
    expect(await bookingRow(result.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'payment_cancelled' });
  });

  it('records an intent cancelled as "abandoned" (by release-holds) as an expired hold', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const intent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    const event: StripeEventLike = {
      id: 'evt_abandoned',
      type: 'payment_intent.canceled',
      data: { object: { ...intent, cancellation_reason: 'abandoned' } },
    };
    expect(await handleStripeEvent(event, webhookDeps)).toBe('cancelled');
    expect(await bookingRow(result.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'hold_expired' });
  });

  it('leaves the booking pending after a failed card so the customer can retry', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const intent = stripe.intents.get([...stripe.intents.keys()][0]!)!;
    const event: StripeEventLike = { id: 'evt_fail', type: 'payment_intent.payment_failed', data: { object: intent } };
    expect(await handleStripeEvent(event, webhookDeps)).toBe('payment_failed');
    expect((await bookingRow(result.bookingId)).status).toBe('pending');
  });

  it('ignores payments that are not GoFleet bookings', async () => {
    const event = succeededEvent({ id: 'pi_other', amount: 100, currency: 'gbp', metadata: {} });
    expect(await handleStripeEvent(event, webhookDeps)).toBe('ignored');
  });
});

describe('release-holds (scheduled every minute)', () => {
  it('cancels the PaymentIntent, then releases the expired hold — once', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const pi = await intentOf(result.bookingId);
    await expire(result.bookingId);

    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 1, paying: 0, failed: 0 });
    expect(stripe.status.get(pi)).toBe('canceled');
    expect(await bookingRow(result.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'hold_expired' });

    // Stripe's payment_intent.canceled event then changes nothing; neither does the next run.
    const event: StripeEventLike = {
      id: 'evt_after_release',
      type: 'payment_intent.canceled',
      data: { object: { ...stripe.intents.get(pi)!, cancellation_reason: 'abandoned' } },
    };
    expect(await handleStripeEvent(event, webhookDeps)).toBe('ignored');
    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 0, paying: 0, failed: 0 });
  });

  it('leaves holds alone until they expire', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 0, paying: 0, failed: 0 });
    expect((await bookingRow(result.bookingId)).status).toBe('pending');
    expect(stripe.status.get(await intentOf(result.bookingId))).toBeUndefined();
  });

  it('a payment made at the last second is confirmed by the webhook, not refunded', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const pi = await intentOf(result.bookingId);
    stripe.status.set(pi, 'succeeded'); // paid just before the hold ran out…
    await expire(result.bookingId); // …and the job runs before the webhook arrives

    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 0, paying: 1, failed: 0 });
    expect((await bookingRow(result.bookingId)).status).toBe('pending');

    expect(await handleStripeEvent(succeededEvent(stripe.intents.get(pi)!), webhookDeps)).toBe('confirmed');
    expect(stripe.refunds.size).toBe(0);
  });

  it('releases a hold that never got a PaymentIntent', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    await db.query(`update public.bookings set stripe_payment_intent_id = null where id = $1`, [result.bookingId]);
    await expire(result.bookingId);
    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 1, paying: 0, failed: 0 });
    expect((await bookingRow(result.bookingId)).status).toBe('cancelled');
  });

  it('a Stripe error on one hold does not stop the others; the next run retries it', async () => {
    const first = await createCheckout(guest, request(guest), checkoutDeps);
    const second = await createCheckout(other, request(other, { pickup: wall(20), return: wall(24) }), checkoutDeps);
    await expire(first.bookingId);
    await expire(second.bookingId);
    stripe.cancelFails.add(await intentOf(first.bookingId));

    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 1, paying: 0, failed: 1 });
    expect((await bookingRow(first.bookingId)).status).toBe('pending');
    expect((await bookingRow(second.bookingId)).status).toBe('cancelled');

    stripe.cancelFails.clear();
    expect(await releaseExpiredHolds(holdDeps)).toEqual({ released: 1, paying: 0, failed: 0 });
    expect((await bookingRow(first.bookingId)).status).toBe('cancelled');
  });

  it('never releases a hold that is no longer expired or pending', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const release = () => asService(() => db.query<{ ok: boolean }>(`select public.release_hold_if_expired($1) as ok`, [result.bookingId]));
    expect((await release()).rows[0]!.ok).toBe(false); // not expired yet

    await expire(result.bookingId);
    expect(await handleStripeEvent(succeededEvent(stripe.intents.get(await intentOf(result.bookingId))!), webhookDeps)).toBe('confirmed');
    expect((await release()).rows[0]!.ok).toBe(false); // paid meanwhile
    expect((await bookingRow(result.bookingId)).status).toBe('confirmed');
  });

  it('without Vault and pg_net (as in this test database) the job releases holds in the database', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    await expire(result.bookingId);
    const { rows } = await db.query<{ mode: string }>(`select public.run_hold_release() as mode`);
    expect(rows[0]!.mode).toBe('database');
    expect(await bookingRow(result.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'hold_expired' });
  });

  it('only the server can run the release functions', async () => {
    for (const claims of [{ role: 'anon' }, { role: 'authenticated', sub: guest }] as const) {
      await expect(as(db, claims, (tx) => tx.query(`select public.run_hold_release()`))).rejects.toMatchObject({ code: '42501' });
      await expect(
        as(db, claims, (tx) => tx.query(`select public.release_hold_if_expired('00000000-0000-4000-8000-000000000000')`)),
      ).rejects.toMatchObject({ code: '42501' });
    }
  });

  it('accepts only the scheduler\'s shared secret', () => {
    expect(isAuthorized('Bearer s3cret-value', 's3cret-value')).toBe(true);
    expect(isAuthorized('Bearer s3cret-valuX', 's3cret-value')).toBe(false);
    expect(isAuthorized('Bearer s3cret-value ', 's3cret-value')).toBe(false);
    expect(isAuthorized('s3cret-value', 's3cret-value')).toBe(false);
    expect(isAuthorized(null, 's3cret-value')).toBe(false);
    expect(isAuthorized('Bearer ', '')).toBe(false); // no secret configured: nobody gets in
  });
});

describe('cancel-booking (staff)', () => {
  /** A booking paid through the webhook, like a real one. */
  async function paidBooking() {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    expect(await handleStripeEvent(succeededEvent(stripe.intents.get(await intentOf(result.bookingId))!), webhookDeps)).toBe('confirmed');
    return result.bookingId;
  }
  const refundRow = async (id: string) =>
    (
      await db.query<{ status: string; cancelled_reason: string; refund_status: string | null; stripe_refund_id: string | null; refunded_at: Date | null }>(
        `select status, cancelled_reason, refund_status, stripe_refund_id, refunded_at from public.bookings where id = $1`,
        [id],
      )
    ).rows[0]!;
  async function expectCancelError(promise: Promise<unknown>, status: number, code: string) {
    const error = await promise.then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(CancelError);
    expect(error).toMatchObject({ status, code });
  }

  it('refunds a paid booking in full when staff cancel it', async () => {
    const id = await paidBooking();
    expect(await cancelBooking(staff, { bookingId: id }, cancelDeps)).toEqual({ refunded: true });
    expect(await refundRow(id)).toMatchObject({ status: 'cancelled', cancelled_reason: 'staff', refund_status: 'refunded', stripe_refund_id: 're_1' });
    expect((await refundRow(id)).refunded_at).not.toBeNull();
    expect([...stripe.staffRefunds.keys()]).toEqual([`staff-cancel-${id}`]);
    expect(cancellationEmails).toEqual([id]); // the customer is told, in their language
  });

  it('a failed refund stays due; cancelling again retries it', async () => {
    const id = await paidBooking();
    stripe.refundFails = true;
    await expectCancelError(cancelBooking(staff, { bookingId: id }, cancelDeps), 502, 'refund_failed');
    expect(await refundRow(id)).toMatchObject({ status: 'cancelled', refund_status: 'due', stripe_refund_id: null });
    expect(cancellationEmails).toEqual([]); // no email until the money is on its way

    stripe.refundFails = false;
    expect(await cancelBooking(staff, { bookingId: id }, cancelDeps)).toEqual({ refunded: true });
    expect(await refundRow(id)).toMatchObject({ refund_status: 'refunded', stripe_refund_id: 're_1' });

    // Once refunded, calling again refunds (and emails) nothing more.
    expect(await cancelBooking(staff, { bookingId: id }, cancelDeps)).toEqual({ refunded: true });
    expect(stripe.staffRefunds.size).toBe(1);
    expect(cancellationEmails).toEqual([id]);
  });

  it('a failing email never fails the cancellation', async () => {
    const id = await paidBooking();
    const noMail: CancelDeps = {
      ...cancelDeps,
      onRefunded: async () => {
        throw new Error('Resend is down');
      },
    };
    expect(await cancelBooking(staff, { bookingId: id }, noMail)).toEqual({ refunded: true });
    expect((await refundRow(id)).refund_status).toBe('refunded');
  });

  it('never refunds twice when Stripe refunded but recording it failed', async () => {
    const id = await paidBooking();
    const flaky: CancelDeps = {
      ...cancelDeps,
      markRefunded: async () => {
        throw new Error('database unreachable');
      },
    };
    await expect(cancelBooking(staff, { bookingId: id }, flaky)).rejects.toThrow('database unreachable');
    expect((await refundRow(id)).refund_status).toBe('due');

    // The retry replays the same idempotency key: Stripe returns the same refund.
    expect(await cancelBooking(staff, { bookingId: id }, cancelDeps)).toEqual({ refunded: true });
    expect(stripe.staffRefunds.size).toBe(1);
    expect((await refundRow(id)).stripe_refund_id).toBe('re_1');
  });

  it('cancelling an unpaid hold stops its payment, with nothing to refund', async () => {
    const result = await createCheckout(guest, request(guest), checkoutDeps);
    const pi = await intentOf(result.bookingId);
    expect(await cancelBooking(staff, { bookingId: result.bookingId }, cancelDeps)).toEqual({ refunded: false });
    expect(stripe.status.get(pi)).toBe('canceled');
    expect(await refundRow(result.bookingId)).toMatchObject({ status: 'cancelled', refund_status: null });
    expect(stripe.staffRefunds.size).toBe(0);
    expect(cancellationEmails).toEqual([]);
  });

  it('only staff and admins can cancel', async () => {
    const id = await paidBooking();
    await expectCancelError(cancelBooking(guest, { bookingId: id }, cancelDeps), 403, 'forbidden');
    expect((await refundRow(id)).status).toBe('confirmed');
  });

  it('a car already picked up cannot be cancelled; unknown or malformed ids are refused', async () => {
    const id = await paidBooking();
    await db.query(`update public.bookings set status = 'picked_up' where id = $1`, [id]);
    await expectCancelError(cancelBooking(staff, { bookingId: id }, cancelDeps), 409, 'not_cancellable');
    expect(stripe.staffRefunds.size).toBe(0);

    await expectCancelError(cancelBooking(staff, { bookingId: '00000000-0000-4000-8000-000000000000' }, cancelDeps), 404, 'not_found');
    await expectCancelError(cancelBooking(staff, { bookingId: 'GF-LON-12345' }, cancelDeps), 400, 'invalid_request');
    await expectCancelError(cancelBooking(staff, null, cancelDeps), 400, 'invalid_request');
  });

  it('only the server can run the cancel and refund functions', async () => {
    const id = await paidBooking();
    for (const claims of [{ role: 'anon' }, { role: 'authenticated', sub: staff }] as const) {
      await expect(as(db, claims, (tx) => tx.query(`select * from public.staff_cancel_booking($1, $2)`, [id, staff]))).rejects.toMatchObject({
        code: '42501',
      });
      await expect(as(db, claims, (tx) => tx.query(`select public.mark_booking_refunded($1, 're_x')`, [id]))).rejects.toMatchObject({
        code: '42501',
      });
    }
  });
});

describe('changing a booking (replaced holds)', () => {
  it("cancels the replaced hold's PaymentIntent at Stripe", async () => {
    const first = await createCheckout(guest, request(guest), checkoutDeps);
    const firstPi = await intentOf(first.bookingId);
    const second = await createCheckout(guest, request(guest, { return: wall(15) }), checkoutDeps);

    expect(await bookingRow(first.bookingId)).toMatchObject({ status: 'cancelled', cancelled_reason: 'replaced' });
    expect(stripe.status.get(firstPi)).toBe('canceled');
    expect((await bookingRow(second.bookingId)).status).toBe('pending');
    expect(stripe.status.get(await intentOf(second.bookingId))).toBeUndefined();
  });
});

describe('confirmation email', () => {
  const base = {
    reference: 'GF-PAR-24817',
    contactName: 'Ada',
    carName: 'Range Rover Sport',
    branchName: 'Paris Gare de Lyon',
    timezone: 'Europe/Paris',
    pickupAt: new Date('2026-12-11T09:00:00Z'),
    returnAt: new Date('2026-12-15T09:00:00Z'),
    pickupType: 'branch' as const,
    deliveryAddress: null,
    total: 816_00,
    currency: 'EUR' as const,
    manageUrl: 'https://gofleet.example/fr/booking/GF-PAR-24817',
  };

  it('is written in the booking locale with local formats', () => {
    const fr = confirmationEmail({ ...base, locale: 'fr' });
    expect(fr.subject).toBe('Votre réservation GoFleet GF-PAR-24817 est confirmée');
    expect(fr.text).toContain('ven. 11 déc., 10:00');
    expect(fr.text.replace(/[\u202f\u00a0]/g, ' ')).toContain('816,00 €');
    expect(fr.html).toContain('lang="fr-FR"');

    const en = confirmationEmail({ ...base, locale: 'en', currency: 'GBP', total: 700_00, timezone: 'Europe/London' });
    expect(en.subject).toBe('Your GoFleet booking GF-PAR-24817 is confirmed');
    expect(en.text).toContain('£700.00');
  });

  it('escapes customer-provided text in the HTML', () => {
    for (const template of [confirmationEmail, cancellationEmail]) {
      const email = template({ ...base, locale: 'en', contactName: '<script>x</script>' });
      expect(email.html).not.toContain('<script>');
      expect(email.html).toContain('&lt;script&gt;');
    }
  });

  it('the cancellation email states the full refund, in the booking locale', () => {
    const fr = cancellationEmail({ ...base, locale: 'fr' });
    expect(fr.subject).toBe('Votre réservation GoFleet GF-PAR-24817 est annulée');
    const frText = fr.text.replace(/[\u202f\u00a0]/g, ' ');
    expect(frText).toContain('intégralement remboursé 816,00 €');
    expect(frText).toContain('Remboursé: 816,00 €');
    expect(fr.text).toContain('ven. 11 déc., 10:00');
    expect(fr.html).toContain('lang="fr-FR"');

    const en = cancellationEmail({ ...base, locale: 'en', currency: 'GBP', total: 700_00, timezone: 'Europe/London' });
    expect(en.subject).toBe('Your GoFleet booking GF-PAR-24817 is cancelled');
    expect(en.text).toContain('we have refunded £700.00 in full');
    expect(en.text).toContain('View your booking: https://gofleet.example/fr/booking/GF-PAR-24817');
  });
});
