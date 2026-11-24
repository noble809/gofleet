/**
 * cancel-booking, minus the I/O. Called by staff from the admin booking detail.
 *
 * 1. The database cancels the booking and, if it was paid, marks the refund as due —
 *    in one update (staff_cancel_booking), after checking the caller is staff.
 * 2. Paid: refund the full amount through Stripe (idempotency key per booking), then
 *    record it. If Stripe fails, the booking stays cancelled with the refund due, and
 *    calling again retries the refund — never refunding twice.
 * 3. Once the refund is recorded, the customer gets a cancellation email (once).
 * 4. Unpaid hold: cancel its PaymentIntent so the payment can't happen any more.
 *
 * TODO(open-question #6): full refund on every staff cancellation; no customer cancellation yet.
 */

export type CancelErrorCode = 'invalid_request' | 'forbidden' | 'not_found' | 'not_cancellable' | 'refund_failed';

export class CancelError extends Error {
  readonly status: number;
  readonly code: CancelErrorCode;

  constructor(status: number, code: CancelErrorCode) {
    super(code);
    this.name = 'CancelError';
    this.status = status;
    this.code = code;
  }
}

export interface CancelState {
  /** A refund is owed and not yet made. */
  refundDue: boolean;
  /** The booking had been paid (so it is refunded, or about to be). */
  paid: boolean;
  paymentIntentId: string | null;
}

export interface CancelDeps {
  /** staff_cancel_booking(): throws Postgres errors (42501, P0002, 22023). */
  cancel(bookingId: string, staffId: string): Promise<CancelState>;
  /** Full refund at Stripe, idempotent per booking. Returns the refund id. */
  refund(bookingId: string, paymentIntentId: string): Promise<string>;
  /** True if this call recorded it (false: an earlier call already had). */
  markRefunded(bookingId: string, refundId: string): Promise<boolean>;
  /** Best effort (the cancellation email); failures are logged, not retried. */
  onRefunded?(bookingId: string): Promise<void>;
  /** Unpaid hold: stop its payment. Best effort. */
  cancelPaymentIntent(paymentIntentId: string): Promise<void>;
}

export interface CancelResult {
  /** The customer's payment has been refunded (now or by an earlier call). */
  refunded: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCancelRequest(body: unknown): string {
  const id = (body as { bookingId?: unknown } | null)?.bookingId;
  if (typeof id !== 'string' || !UUID.test(id)) throw new CancelError(400, 'invalid_request');
  return id;
}

/** Postgres error codes from staff_cancel_booking(). */
const PG_ERRORS: Record<string, [number, CancelErrorCode]> = {
  '42501': [403, 'forbidden'],
  P0002: [404, 'not_found'],
  '22023': [409, 'not_cancellable'], // e.g. already picked up
};

export async function cancelBooking(staffId: string, body: unknown, deps: CancelDeps): Promise<CancelResult> {
  const bookingId = parseCancelRequest(body);

  let state: CancelState;
  try {
    state = await deps.cancel(bookingId, staffId);
  } catch (error) {
    const known = PG_ERRORS[(error as { code?: string }).code ?? ''];
    if (known) throw new CancelError(...known);
    throw error;
  }

  if (state.refundDue) {
    if (!state.paymentIntentId) {
      console.error('cancel-booking: paid booking without a PaymentIntent', bookingId);
      throw new CancelError(502, 'refund_failed');
    }
    let refundId: string;
    try {
      refundId = await deps.refund(bookingId, state.paymentIntentId);
    } catch (error) {
      console.error('cancel-booking: refund failed, still due', bookingId, error);
      throw new CancelError(502, 'refund_failed');
    }
    if (await deps.markRefunded(bookingId, refundId)) {
      try {
        await deps.onRefunded?.(bookingId);
      } catch (error) {
        console.error('cancel-booking: post-refund step failed', bookingId, error);
      }
    }
    return { refunded: true };
  }

  if (!state.paid && state.paymentIntentId) {
    try {
      await deps.cancelPaymentIntent(state.paymentIntentId);
    } catch (error) {
      // The hold is released either way; a payment that still arrives is refunded by the webhook.
      console.error('cancel-booking: could not cancel the PaymentIntent', state.paymentIntentId, error);
    }
  }
  return { refunded: state.paid };
}
