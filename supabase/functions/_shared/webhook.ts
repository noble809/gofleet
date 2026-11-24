/**
 * stripe-webhook, minus the I/O. The Deno entry verifies the Stripe signature first;
 * this module decides what a verified event means for the booking.
 *
 * - The webhook is the ONLY thing that confirms a booking (CLAUDE.md).
 * - Idempotent: the same event can arrive twice, or two events race. Updates are
 *   conditional (status = 'pending' and the PaymentIntent matches) and refunds use a
 *   Stripe idempotency key, so replays change nothing.
 * - A payment that arrives after its hold expired (or for the wrong amount) is
 *   refunded, never confirmed — the car may already belong to someone else.
 */
import type { BookingStatus, Currency } from './domain.ts';

export interface PaymentIntentLike {
  id: string;
  amount: number;
  amount_received?: number;
  currency: string;
  latest_charge?: string | { id: string } | null;
  metadata?: Record<string, string>;
  /** Set on cancelled intents; "abandoned" is what release-holds uses for expired holds. */
  cancellation_reason?: string | null;
}

export interface StripeEventLike {
  id: string;
  type: string;
  data: { object: PaymentIntentLike };
}

export interface WebhookBooking {
  id: string;
  status: BookingStatus;
  totalPrice: number;
  currency: Currency;
  paymentIntentId: string | null;
}

export interface WebhookDeps {
  isProcessed(eventId: string): Promise<boolean>;
  markProcessed(eventId: string, type: string): Promise<void>;
  getBooking(bookingId: string): Promise<WebhookBooking | null>;
  /** Pending → confirmed, only if still pending with this PaymentIntent. True if it changed. */
  confirmBooking(bookingId: string, payment: { paymentIntentId: string; chargeId: string }): Promise<boolean>;
  /** Pending → cancelled. True if it changed. */
  cancelBooking(bookingId: string, reason: string): Promise<boolean>;
  refund(paymentIntentId: string, reason: string): Promise<void>;
  /** Best effort (e.g. confirmation email); failures are logged, not retried. */
  onConfirmed?(bookingId: string): Promise<void>;
}

export type WebhookOutcome =
  | 'duplicate'
  | 'ignored'
  | 'confirmed'
  | 'already_confirmed'
  | 'refunded'
  | 'cancelled'
  | 'payment_failed';

const ACTIVE: BookingStatus[] = ['confirmed', 'out_for_delivery', 'picked_up', 'returned'];

export async function handleStripeEvent(event: StripeEventLike, deps: WebhookDeps): Promise<WebhookOutcome> {
  if (await deps.isProcessed(event.id)) return 'duplicate';
  const outcome = await route(event, deps);
  await deps.markProcessed(event.id, event.type);
  return outcome;
}

async function route(event: StripeEventLike, deps: WebhookDeps): Promise<WebhookOutcome> {
  const intent = event.data.object;
  const bookingId = intent.metadata?.booking_id;
  if (!bookingId) return 'ignored'; // Not a GoFleet booking payment.

  switch (event.type) {
    case 'payment_intent.succeeded':
      return succeeded(intent, bookingId, deps);
    case 'payment_intent.canceled': {
      // Usually release-holds got there first and this changes nothing.
      const reason = intent.cancellation_reason === 'abandoned' ? 'hold_expired' : 'payment_cancelled';
      return (await deps.cancelBooking(bookingId, reason)) ? 'cancelled' : 'ignored';
    }
    case 'payment_intent.payment_failed':
      // The customer can retry with another card while the hold lasts.
      return 'payment_failed';
    default:
      return 'ignored';
  }
}

async function succeeded(intent: PaymentIntentLike, bookingId: string, deps: WebhookDeps): Promise<WebhookOutcome> {
  const booking = await deps.getBooking(bookingId);
  if (!booking || booking.paymentIntentId !== intent.id) {
    await deps.refund(intent.id, 'booking_not_found');
    return 'refunded';
  }

  const received = intent.amount_received ?? intent.amount;
  if (received !== booking.totalPrice || intent.currency.toUpperCase() !== booking.currency) {
    await deps.refund(intent.id, 'amount_mismatch');
    await deps.cancelBooking(booking.id, 'amount_mismatch');
    return 'refunded';
  }

  if (ACTIVE.includes(booking.status)) return 'already_confirmed';

  if (booking.status === 'pending') {
    const chargeId =
      typeof intent.latest_charge === 'string' ? intent.latest_charge : (intent.latest_charge?.id ?? intent.id);
    if (await deps.confirmBooking(booking.id, { paymentIntentId: intent.id, chargeId })) {
      try {
        await deps.onConfirmed?.(booking.id);
      } catch (error) {
        console.error('post-confirmation step failed', error);
      }
      return 'confirmed';
    }
    // Lost a race: look again.
    const now = await deps.getBooking(booking.id);
    if (now && ACTIVE.includes(now.status)) return 'already_confirmed';
  }

  // Cancelled (hold expired) — the slot may be gone. Give the money back.
  await deps.refund(intent.id, 'hold_expired');
  return 'refunded';
}
