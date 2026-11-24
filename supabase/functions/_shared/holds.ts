/**
 * release-holds, minus the I/O. Runs every minute (pg_cron → pg_net → the Edge Function).
 *
 * For each pending booking whose hold has expired:
 * 1. Cancel its PaymentIntent at Stripe first, so a late payment can't start.
 * 2. Only once Stripe says the intent is cancelled, release the booking (pending →
 *    cancelled, 'hold_expired'), so the car is free again.
 *
 * If the customer paid at the last second (the intent already succeeded or is
 * processing), the booking is left pending for the webhook to confirm: the slot is
 * still theirs, because a new hold on the car would have released this one first.
 * Errors on one hold never stop the others; the next run retries.
 */

export interface ExpiredHold {
  id: string;
  paymentIntentId: string | null;
}

export interface HoldReleaseDeps {
  /** Pending bookings whose hold has expired, oldest first. */
  expiredHolds(limit: number): Promise<ExpiredHold[]>;
  /**
   * Ask Stripe to cancel the intent (reason "abandoned") and return its status afterwards —
   * also when it could no longer be cancelled (e.g. "succeeded", "processing").
   */
  cancelPaymentIntent(paymentIntentId: string): Promise<string>;
  /** Pending and expired → cancelled ('hold_expired'). True if it changed. */
  releaseHold(bookingId: string): Promise<boolean>;
}

export interface HoldReleaseSummary {
  /** Holds released (the car is free again). */
  released: number;
  /** Left pending: paid or being paid at the last second; the webhook decides. */
  paying: number;
  /** Left pending after an error or an unexpected intent status; retried next run. */
  failed: number;
}

/** Intent states where the money may still arrive: never release the booking under them. */
const PAYING = new Set(['succeeded', 'processing', 'requires_capture']);

export async function releaseExpiredHolds(deps: HoldReleaseDeps, limit = 50): Promise<HoldReleaseSummary> {
  const summary: HoldReleaseSummary = { released: 0, paying: 0, failed: 0 };

  for (const hold of await deps.expiredHolds(limit)) {
    try {
      if (hold.paymentIntentId) {
        const status = await deps.cancelPaymentIntent(hold.paymentIntentId);
        if (PAYING.has(status)) {
          summary.paying += 1;
          continue;
        }
        if (status !== 'canceled') {
          console.error('release-holds: unexpected PaymentIntent status', hold.paymentIntentId, status);
          summary.failed += 1;
          continue;
        }
      }
      // False if something else got there first (the webhook, a new hold on the car).
      if (await deps.releaseHold(hold.id)) summary.released += 1;
    } catch (error) {
      console.error('release-holds: failed for booking', hold.id, error);
      summary.failed += 1;
    }
  }
  return summary;
}

/** Constant-time check of "Authorization: Bearer <secret>" (the scheduler's shared secret). */
export function isAuthorized(header: string | null, secret: string): boolean {
  if (!secret) return false;
  const expected = new TextEncoder().encode(`Bearer ${secret}`);
  const actual = new TextEncoder().encode(header ?? '');
  let diff = expected.length ^ actual.length;
  for (let i = 0; i < expected.length; i += 1) diff |= expected[i]! ^ (actual[i] ?? 0);
  return diff === 0;
}
