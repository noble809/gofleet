import { createContext, useContext, type Dispatch } from 'react';
import type { Quote } from '@/lib/pricing';
import type { Branch, CarListing, Extra } from '@/types/domain';
import { firstIncompleteStep, STEPS, type BookingDraft, type DraftAction, type StepKey } from './draft';

export interface BookingContextValue {
  car: CarListing;
  branch: Branch;
  extras: Extra[];
  draft: BookingDraft;
  dispatch: Dispatch<DraftAction>;
  /** Display total (the server recalculates at checkout). */
  quote: Quote | null;
  period: { from: Date; to: Date } | null;
  /** Branch name, or the delivery address once entered. */
  place: string;
  now: number;
  today: string;
  stepPath: (step: StepKey) => string;
}

export const BookingContext = createContext<BookingContextValue | null>(null);

export function useBooking(): BookingContextValue {
  const value = useContext(BookingContext);
  if (!value) throw new Error('useBooking must be used inside the booking layout');
  return value;
}

/** Where to send someone who opens a step before finishing the earlier ones (null = stay). */
export function useStepRedirect(step: StepKey): string | null {
  const { draft, branch, now, today, stepPath } = useBooking();
  const first = firstIncompleteStep(draft, { now: new Date(now), branch, today });
  // Extras has nothing required, so it only needs the dates.
  const required = first === 'driver' && step === 'extras' ? 'checkout' : first;
  return STEPS.indexOf(step) > STEPS.indexOf(required) ? stepPath(first) : null;
}
