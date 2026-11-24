/**
 * POST /functions/v1/release-holds — called every minute by pg_cron (via pg_net), not
 * by browsers. verify_jwt = false (config.toml); the caller must send the shared
 * CRON_SECRET as a bearer token (stored in Vault for the cron job). See README.
 *
 * Cancels the PaymentIntents of expired holds, then releases the bookings.
 */
import Stripe from 'npm:stripe@23';
import { isAuthorized, releaseExpiredHolds, type HoldReleaseDeps } from '../_shared/holds.ts';
import { adminClient, env, json, stripeClient } from '../_shared/runtime.ts';

const db = adminClient();
const stripe = stripeClient();
const cronSecret = env('CRON_SECRET');

const deps: HoldReleaseDeps = {
  async expiredHolds(limit) {
    const { data, error } = await db
      .from('bookings')
      .select('id, stripe_payment_intent_id')
      .eq('status', 'pending')
      .lte('hold_expires_at', new Date().toISOString())
      .order('hold_expires_at')
      .limit(limit);
    if (error) throw error;
    return data.map((b) => ({ id: b.id as string, paymentIntentId: b.stripe_payment_intent_id as string | null }));
  },

  async cancelPaymentIntent(id) {
    try {
      const intent = await stripe.paymentIntents.cancel(id, { cancellation_reason: 'abandoned' });
      return intent.status;
    } catch (error) {
      // Already cancelled, or paid/being paid: report where it stands instead.
      if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'payment_intent_unexpected_state') {
        return (await stripe.paymentIntents.retrieve(id)).status;
      }
      throw error;
    }
  },

  async releaseHold(bookingId) {
    // In the database, against its own clock: still pending and really expired.
    const { data, error } = await db.rpc('release_hold_if_expired', { p_booking_id: bookingId });
    if (error) throw error;
    return data === true;
  },
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  if (!isAuthorized(req.headers.get('authorization'), cronSecret)) return new Response('unauthorized', { status: 401 });

  try {
    const summary = await releaseExpiredHolds(deps);
    if (summary.released || summary.paying || summary.failed) console.log('release-holds', summary);
    return json(summary);
  } catch (error) {
    console.error('release-holds failed', error);
    return json({ error: 'server_error' }, 500);
  }
});
