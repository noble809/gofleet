/**
 * POST /functions/v1/stripe-webhook — called by Stripe, not the browser.
 * verify_jwt = false (config.toml); authenticity comes from the Stripe signature,
 * verified before anything else. This is the ONLY place a booking gets confirmed.
 *
 * Local: stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook
 * Events: payment_intent.succeeded, payment_intent.payment_failed, payment_intent.canceled
 */
import Stripe from 'npm:stripe@23';
import type { BookingStatus, Currency, Lang, PickupType } from '../_shared/domain.ts';
import { confirmationEmail } from '../_shared/email.ts';
import { adminClient, env, json, stripeClient } from '../_shared/runtime.ts';
import { handleStripeEvent, type StripeEventLike, type WebhookDeps } from '../_shared/webhook.ts';

const db = adminClient();
const stripe = stripeClient();
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const webhookSecret = env('STRIPE_WEBHOOK_SECRET');

async function sendConfirmationEmail(bookingId: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return; // Email is optional in local/demo setups.

  const { data: b, error } = await db
    .from('bookings')
    .select(
      'reference, contact_name, contact_email, locale, period, pickup_type, delivery_address, total_price, currency, cars(make, model), branches(name, timezone)',
    )
    .eq('id', bookingId)
    .single();
  if (error) throw error;

  const [from, to] = String(b.period).replace(/[[)"]/g, '').split(',');
  const car = b.cars as unknown as { make: string; model: string };
  const branch = b.branches as unknown as { name: string; timezone: string };
  const site = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';
  const email = confirmationEmail({
    locale: b.locale as Lang,
    reference: b.reference,
    contactName: b.contact_name,
    carName: `${car.make} ${car.model}`,
    branchName: branch.name,
    timezone: branch.timezone,
    pickupAt: new Date(from!),
    returnAt: new Date(to!),
    pickupType: b.pickup_type as PickupType,
    deliveryAddress: b.delivery_address,
    total: b.total_price,
    currency: b.currency as Currency,
    manageUrl: `${site}/${b.locale}/booking/${b.reference}`,
  });

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('EMAIL_FROM') ?? 'GoFleet <onboarding@resend.dev>',
      to: [b.contact_email],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text()}`);
}

const deps: WebhookDeps = {
  async isProcessed(eventId) {
    const { data, error } = await db.from('stripe_events').select('id').eq('id', eventId).maybeSingle();
    if (error) throw error;
    return data !== null;
  },

  async markProcessed(eventId, type) {
    const { error } = await db.from('stripe_events').upsert({ id: eventId, type }, { ignoreDuplicates: true });
    if (error) throw error;
  },

  async getBooking(bookingId) {
    const { data, error } = await db
      .from('bookings')
      .select('id, status, total_price, currency, stripe_payment_intent_id')
      .eq('id', bookingId)
      .maybeSingle();
    if (error) throw error;
    return data
      ? {
          id: data.id,
          status: data.status as BookingStatus,
          totalPrice: data.total_price,
          currency: data.currency as Currency,
          paymentIntentId: data.stripe_payment_intent_id,
        }
      : null;
  },

  async confirmBooking(bookingId, { paymentIntentId, chargeId }) {
    const { data, error } = await db
      .from('bookings')
      .update({ status: 'confirmed', paid_at: new Date().toISOString(), stripe_payment_id: chargeId })
      .eq('id', bookingId)
      .eq('status', 'pending')
      .eq('stripe_payment_intent_id', paymentIntentId)
      .select('id');
    if (error) throw error;
    return data.length > 0;
  },

  async cancelBooking(bookingId, reason) {
    const { data, error } = await db
      .from('bookings')
      .update({ status: 'cancelled', cancelled_reason: reason })
      .eq('id', bookingId)
      .eq('status', 'pending')
      .select('id');
    if (error) throw error;
    return data.length > 0;
  },

  async refund(paymentIntentId, reason) {
    await stripe.refunds.create(
      { payment_intent: paymentIntentId, reason: 'requested_by_customer', metadata: { gofleet_reason: reason } },
      { idempotencyKey: `refund-${paymentIntentId}` },
    );
  },

  onConfirmed: sendConfirmationEmail,
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('missing signature', { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret, undefined, cryptoProvider);
  } catch {
    return new Response('bad signature', { status: 400 });
  }

  try {
    const outcome = await handleStripeEvent(event as unknown as StripeEventLike, deps);
    return json({ received: true, outcome });
  } catch (error) {
    console.error('stripe-webhook failed', event.id, error);
    return json({ error: 'server_error' }, 500); // Stripe retries
  }
});
