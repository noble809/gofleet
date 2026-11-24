import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Lock, Timer } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Checkbox } from '@/components/Checkbox';
import { InlineStatus } from '@/components/InlineStatus';
import { formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import { useBooking } from './BookingContext';
import { clearDraft, type HeldCheckout } from './draft';
import { StepActions } from './StepActions';

interface PaymentFormProps {
  checkout: HeldCheckout;
  nowMs: number;
}

/**
 * Stripe Payment Element (card, Apple Pay, Google Pay), terms, and the Gold Pay button.
 * Paying does NOT confirm the booking — the confirmation page waits for the webhook.
 */
export function PaymentForm({ checkout, nowMs }: PaymentFormProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();
  const { car, stepPath } = useBooking();
  const [terms, setTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const secondsLeft = Math.max(0, Math.floor((new Date(checkout.holdExpiresAt).getTime() - nowMs) / 1000));
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
  const amount = formatPrice(checkout.total, checkout.currency, lang, { exact: true });
  const confirmationPath = `/${lang}/booking/${checkout.reference}`;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!terms) {
      setTermsError(true);
      return;
    }
    if (!stripe || !elements) return;
    setBusy(true);
    setFailure(null);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: { return_url: `${window.location.origin}${confirmationPath}` },
    });
    if (error) {
      const intentStatus = error.code === 'payment_intent_unexpected_state' ? error.payment_intent?.status : undefined;
      if (intentStatus === 'succeeded' || intentStatus === 'processing') {
        // Already paid (another tab, a double submit): the confirmation page waits for the webhook.
        clearDraft(car.id);
        navigate(confirmationPath);
        return;
      }
      // Cancelled by release-holds: the hold ran out. Card and validation messages come
      // localised from Stripe; others get ours.
      setFailure(
        intentStatus === 'canceled'
          ? t('payment.expired')
          : error.type === 'card_error' || error.type === 'validation_error'
            ? (error.message ?? t('payment.failed'))
            : t('payment.failed'),
      );
      setBusy(false);
      return;
    }
    if (paymentIntent && ['succeeded', 'processing', 'requires_capture'].includes(paymentIntent.status)) {
      clearDraft(car.id);
      navigate(confirmationPath);
      return;
    }
    setFailure(t('payment.failed'));
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <p className="flex items-center gap-2 rounded-control bg-accent-soft px-4 py-3 text-body-s text-fg" aria-live="off">
        <Timer aria-hidden className="size-4 shrink-0 text-fg-accent" strokeWidth={1.75} />
        <span>
          {t('payment.held', { reference: checkout.reference })}{' '}
          <span className="font-semibold tabular-nums" role="timer" aria-label={t('payment.timeLeft', { time: countdown })}>
            {countdown}
          </span>
        </span>
      </p>

      <div className="rounded-card border border-divider bg-surface p-5 sm:p-6">
        <PaymentElement
          onReady={() => setReady(true)}
          options={{ layout: 'tabs', wallets: { applePay: 'auto', googlePay: 'auto' } }}
        />
      </div>

      {/* TODO(open-question #12): link the terms and privacy pages once they exist. */}
      <Checkbox
        label={t('payment.terms')}
        checked={terms}
        onChange={(e) => {
          setTerms(e.target.checked);
          setTermsError(false);
        }}
        error={termsError ? t('payment.termsRequired') : undefined}
      />

      {failure && (
        <div role="alert">
          <InlineStatus tone="danger" text={failure} />
        </div>
      )}

      <p className="flex items-start gap-2 text-caption text-fg-secondary">
        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
        {t('payment.secureNote')}
      </p>

      <StepActions
        back={stepPath('driver')}
        label={t('payment.pay', { amount })}
        disabled={!stripe || !ready || secondsLeft === 0}
        busy={busy}
      />
    </form>
  );
}
