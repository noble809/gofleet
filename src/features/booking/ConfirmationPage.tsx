import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';
import { InlineStatus } from '@/components/InlineStatus';
import type { BookingView } from '@/lib/api/bookings';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { CreateAccountPrompt } from '../account/CreateAccountPrompt';
import { BookingDetails } from './BookingDetails';
import { BookingLookup } from './BookingLookup';
import { useBookingPoll } from './useBookingPoll';

/** /:lang/booking/:ref — after payment, or from the confirmation email. */
export function ConfirmationPage() {
  const { t } = useTranslation('booking');
  const { ref = '' } = useParams();
  const [params] = useSearchParams();
  const poll = useBookingPoll(ref);
  const [lookedUp, setLookedUp] = useState<BookingView | null>(null);
  useDocumentTitle(`${ref.toUpperCase()} — GoFleet`);

  // Redirect-based payment methods come back with ?redirect_status=…; it's only a hint,
  // the booking status (set by the webhook) is what counts.
  const redirectFailed = params.get('redirect_status') === 'failed';
  const booking = lookedUp ?? poll.booking;

  return (
    <div className="page-container flex flex-col gap-8 py-10 lg:py-16">
      {redirectFailed && <InlineStatus tone="danger" text={t('payment.failed')} />}
      {poll.error && !lookedUp && <InlineStatus tone="danger" text={t('state.error', { ns: 'common' })} />}
      {booking === undefined && !poll.error && <div className="h-96 animate-pulse rounded-card bg-subtle" aria-busy="true" />}
      {booking === null && <BookingLookup reference={ref.toUpperCase()} onFound={setLookedUp} />}
      {booking && <BookingDetails booking={booking} stillPending={poll.gaveUp} />}
      {booking && booking.status !== 'cancelled' && <CreateAccountPrompt email={booking.contactEmail} />}
    </div>
  );
}
