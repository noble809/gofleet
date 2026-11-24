/**
 * POST /functions/v1/create-checkout
 * Auth: the caller's Supabase session (guests use an anonymous session).
 * Body: CheckoutRequest (see src/types/checkout.ts). Prices are never accepted from the client.
 * Returns: CheckoutResult with the PaymentIntent client secret, or { error, field? }.
 */
import { CheckoutError, createCheckout, type CheckoutDeps } from '../_shared/checkout.ts';
import type { Currency } from '../_shared/domain.ts';
import { adminClient, cancelPaymentIntent, corsHeaders, json, stripeClient } from '../_shared/runtime.ts';

const db = adminClient();
const stripe = stripeClient();

const deps: CheckoutDeps = {
  async loadCar(carId) {
    const { data: car, error } = await db
      .from('car_listings')
      .select('id, daily_price, currency, timezone, branch_id')
      .eq('id', carId)
      .eq('is_active', true)
      .maybeSingle();
    if (error) throw error;
    if (!car) return null;
    const { data: branch, error: branchError } = await db
      .from('branches')
      .select('delivery_fee, opens_at, closes_at')
      .eq('id', car.branch_id)
      .eq('is_active', true)
      .maybeSingle();
    if (branchError) throw branchError;
    if (!branch) return null;
    return {
      id: car.id,
      dailyPrice: car.daily_price,
      currency: car.currency as Currency,
      timezone: car.timezone,
      deliveryFee: branch.delivery_fee,
      opensAt: String(branch.opens_at).slice(0, 5),
      closesAt: String(branch.closes_at).slice(0, 5),
    };
  },

  async loadExtras(currency) {
    const { data, error } = await db
      .from('extras')
      .select('id, code, kind, price, pricing, currency, max_quantity')
      .eq('currency', currency)
      .eq('is_active', true);
    if (error) throw error;
    return data.map((e) => ({
      id: e.id,
      code: e.code,
      kind: e.kind,
      price: e.price,
      pricing: e.pricing,
      currency: e.currency,
      maxQuantity: e.max_quantity,
    }));
  },

  async createHold(payload) {
    const { data, error } = await db.rpc('create_booking_hold', { p: payload }).single<{
      id: string;
      reference: string;
      hold_expires_at: string;
    }>();
    if (error) {
      if (error.code === '23P01') throw new CheckoutError(409, 'car_unavailable');
      if (error.code === '22023') throw new CheckoutError(400, 'invalid_booking', error.message);
      if (error.code === 'P0002') throw new CheckoutError(404, 'car_not_found');
      throw error;
    }
    return { id: data.id, reference: data.reference, holdExpiresAt: data.hold_expires_at };
  },

  async createPaymentIntent({ bookingId, reference, amount, currency, email, locale }) {
    const intent = await stripe.paymentIntents.create(
      {
        amount,
        currency: currency.toLowerCase(),
        automatic_payment_methods: { enabled: true },
        receipt_email: email,
        description: `GoFleet booking ${reference}`,
        metadata: { booking_id: bookingId, reference, locale },
      },
      { idempotencyKey: `booking-${bookingId}` },
    );
    if (!intent.client_secret) throw new Error('PaymentIntent has no client secret');
    return { id: intent.id, clientSecret: intent.client_secret };
  },

  async attachPaymentIntent(bookingId, paymentIntentId) {
    const { error } = await db.from('bookings').update({ stripe_payment_intent_id: paymentIntentId }).eq('id', bookingId);
    if (error) throw error;
  },

  async releaseHold(bookingId) {
    await db
      .from('bookings')
      .update({ status: 'cancelled', cancelled_reason: 'payment_setup_failed' })
      .eq('id', bookingId)
      .eq('status', 'pending');
  },

  async releaseOwnHolds(carId, userId) {
    const { data, error } = await db.rpc('release_own_holds', { p_car_id: carId, p_user_id: userId });
    if (error) throw error;
    return (data ?? []) as string[];
  },

  async cancelPaymentIntent(id) {
    await cancelPaymentIntent(stripe, id, 'requested_by_customer');
  },

  now: () => new Date(),
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'invalid_request' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!auth.user) return json({ error: 'unauthorized' }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_request', field: 'body' }, 400);
  }

  try {
    return json(await createCheckout(auth.user.id, body, deps));
  } catch (error) {
    if (error instanceof CheckoutError) return json({ error: error.code, field: error.field }, error.status);
    console.error('create-checkout failed', error);
    return json({ error: 'server_error' }, 500);
  }
});
