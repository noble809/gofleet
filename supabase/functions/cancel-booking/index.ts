/**
 * POST /functions/v1/cancel-booking — staff cancel a booking from the admin.
 * Auth: the caller's Supabase session; the database checks they are staff or admin.
 * Body: { bookingId }. Returns { refunded } or { error }.
 *
 * Paid bookings are refunded in full through Stripe (TODO(open-question #6)). Calling it
 * again on a cancelled booking whose refund failed retries the refund.
 */
import { CancelError, cancelBooking, type CancelDeps } from '../_shared/cancel.ts';
import { sendBookingEmail } from '../_shared/mail.ts';
import { adminClient, cancelPaymentIntent, corsHeaders, json, stripeClient } from '../_shared/runtime.ts';

const db = adminClient();
const stripe = stripeClient();

const deps: CancelDeps = {
  async cancel(bookingId, staffId) {
    const { data, error } = await db.rpc('staff_cancel_booking', { p_booking_id: bookingId, p_staff_id: staffId }).single();
    if (error) throw error; // keeps the Postgres code (42501, P0002, 22023)
    const row = data as { refund_due: boolean; paid: boolean; payment_intent_id: string | null };
    return { refundDue: row.refund_due, paid: row.paid, paymentIntentId: row.payment_intent_id };
  },

  async refund(bookingId, paymentIntentId) {
    // No amount: refunds everything that was paid. Same key on a retry → the same refund.
    const refund = await stripe.refunds.create(
      { payment_intent: paymentIntentId, reason: 'requested_by_customer', metadata: { booking_id: bookingId, gofleet_reason: 'staff_cancelled' } },
      { idempotencyKey: `staff-cancel-${bookingId}` },
    );
    return refund.id;
  },

  async markRefunded(bookingId, refundId) {
    const { data, error } = await db.rpc('mark_booking_refunded', { p_booking_id: bookingId, p_refund_id: refundId });
    if (error) throw error;
    return data === true;
  },

  onRefunded: (bookingId) => sendBookingEmail(db, bookingId, 'cancellation'),

  async cancelPaymentIntent(id) {
    await cancelPaymentIntent(stripe, id, 'requested_by_customer');
  },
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
    return json({ error: 'invalid_request' }, 400);
  }

  try {
    return json(await cancelBooking(auth.user.id, body, deps));
  } catch (error) {
    if (error instanceof CancelError) return json({ error: error.code }, error.status);
    console.error('cancel-booking failed', error);
    return json({ error: 'server_error' }, 500);
  }
});
