import { CheckoutRequestError, startCheckout } from '@/lib/api/checkout';
import { useAsync } from '@/lib/useAsync';
import { useLang } from '@/i18n/useLang';
import type { CheckoutErrorCode, CheckoutResult } from '@/types/checkout';
import { useBooking } from './BookingContext';
import { fingerprint, toCheckoutRequest, type HeldCheckout } from './draft';

// One request per draft, even if React mounts the step twice (StrictMode) or the
// customer double-clicks: concurrent callers share the in-flight promise.
const inflight = new Map<string, Promise<CheckoutResult>>();

export type CheckoutSession =
  | { status: 'loading' }
  | { status: 'ready'; checkout: HeldCheckout }
  | { status: 'expired'; renew: () => void }
  | { status: 'error'; code: CheckoutErrorCode; retry: () => void };

/**
 * Holds the car and opens a PaymentIntent for the current draft, or reuses the one
 * already open if nothing changed. An expired hold is never renewed silently (that
 * would reset the card form): the customer asks for a new one.
 */
export function useCheckoutSession(enabled: boolean, nowMs: number): CheckoutSession {
  const lang = useLang();
  const { draft, dispatch } = useBooking();
  const request = toCheckoutRequest(draft, lang);
  const fp = fingerprint(request);
  const held = draft.checkout?.fingerprint === fp ? draft.checkout : null;

  const session = useAsync(enabled && !held ? `checkout:${fp}` : null, async () => {
    let pending = inflight.get(fp);
    if (!pending) {
      pending = startCheckout(request).finally(() => inflight.delete(fp));
      inflight.set(fp, pending);
    }
    const result = await pending;
    dispatch({ type: 'checkout', checkout: { ...result, fingerprint: fp } });
    return result;
  });

  if (held) {
    if (new Date(held.holdExpiresAt).getTime() > nowMs) return { status: 'ready', checkout: held };
    return { status: 'expired', renew: () => dispatch({ type: 'checkout', checkout: null }) };
  }
  if (session.status === 'error') {
    const code = session.error instanceof CheckoutRequestError ? session.error.code : 'server_error';
    return { status: 'error', code, retry: session.reload };
  }
  return { status: 'loading' };
}
