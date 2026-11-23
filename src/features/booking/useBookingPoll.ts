import { useEffect, useState } from 'react';
import { fetchOwnBooking, type BookingView } from '@/lib/api/bookings';

const INTERVAL_MS = 2000;
const MAX_TRIES = 45; // ~90 s

export interface BookingPoll {
  /** undefined while loading; null when not found (not this visitor's booking). */
  booking: BookingView | null | undefined;
  error: Error | null;
  /** Still pending after the polling window. */
  gaveUp: boolean;
}

/**
 * Loads the visitor's own booking and, while it's pending, polls until the Stripe
 * webhook has confirmed it. The page never confirms anything itself.
 */
export function useBookingPoll(reference: string): BookingPoll {
  const [state, setState] = useState<BookingPoll & { reference: string }>({
    reference,
    booking: undefined,
    error: null,
    gaveUp: false,
  });

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    async function tick() {
      try {
        const booking = await fetchOwnBooking(reference);
        if (!active) return;
        tries += 1;
        const pending = booking?.status === 'pending';
        setState({ reference, booking, error: null, gaveUp: pending && tries >= MAX_TRIES });
        if (pending && tries < MAX_TRIES) timer = setTimeout(tick, INTERVAL_MS);
      } catch (error) {
        if (active) setState({ reference, booking: undefined, error: error as Error, gaveUp: false });
      }
    }
    void tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [reference]);

  return state.reference === reference ? state : { booking: undefined, error: null, gaveUp: false };
}
