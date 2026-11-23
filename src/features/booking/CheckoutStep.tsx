import { Elements } from '@stripe/react-stripe-js';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { formatDateTime } from '@/lib/format';
import { getStripe, STRIPE_FONTS, stripeAppearance } from '@/lib/stripe';
import { isDemoMode } from '@/lib/supabase';
import { useResolvedTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { useLang } from '@/i18n/useLang';
import { useBooking, useStepRedirect } from './BookingContext';
import { PaymentForm } from './PaymentForm';
import { StepActions } from './StepActions';
import { useCheckoutSession } from './useCheckoutSession';

/** Step 4 — Payment: review, then Stripe. The car is held for 15 minutes while paying. */
export function CheckoutStep() {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const redirect = useStepRedirect('checkout');
  const { car, draft, period, place, stepPath } = useBooking();
  const theme = useResolvedTheme();
  const nowMs = useNow(1000);
  const stripe = getStripe();
  const canPay = !isDemoMode && stripe !== null;
  const session = useCheckoutSession(canPay && !redirect, nowMs);
  if (redirect) return <Navigate to={redirect} replace />;

  const tz = car.branch.timezone;
  const review: Array<{ label: string; value: string; to: string }> = [
    {
      label: t('summary.pickup'),
      value: period ? formatDateTime(period.from, lang, tz) : '—',
      to: stepPath('dates'),
    },
    { label: t('summary.return'), value: period ? formatDateTime(period.to, lang, tz) : '—', to: stepPath('dates') },
    { label: t('summary.place'), value: place, to: stepPath('dates') },
    { label: t('review.drivers'), value: draft.drivers.map((d) => d.fullName).join(', '), to: stepPath('driver') },
    { label: t('review.contact'), value: draft.contact.email, to: stepPath('driver') },
  ];

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-heading-l text-fg">{t('steps.checkout')}</h1>

      <section aria-labelledby="review-title" className="flex flex-col gap-4">
        <h2 id="review-title" className="text-heading-s text-fg">
          {t('review.title')}
        </h2>
        <dl className="divide-y divide-divider rounded-card border border-divider bg-surface">
          {review.map((row) => (
            <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3.5 text-body-s">
              <dt className="text-fg-secondary">{row.label}</dt>
              <dd className="flex items-baseline gap-4 text-right text-fg">
                <span>{row.value}</span>
                <Link to={row.to} className="rounded-sm text-body-s-medium text-fg-accent hover:underline">
                  {t('review.change')}
                </Link>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="payment-title" className="flex flex-col gap-4">
        <h2 id="payment-title" className="text-heading-s text-fg">
          {t('payment.title')}
        </h2>

        {!canPay && (
          <>
            <InlineStatus tone="info" text={t('payment.unavailable')} />
            <StepActions back={stepPath('driver')} label={t('payment.payDisabled')} disabled />
          </>
        )}

        {canPay && session.status === 'loading' && <InlineStatus tone="neutral" text={t('payment.holding')} />}

        {canPay && session.status === 'error' && (
          <div role="alert" className="flex flex-col items-start gap-4">
            <InlineStatus tone="danger" text={t(`payment.errors.${errorKey(session.code)}`)} />
            {session.code === 'car_unavailable' ? (
              <Link to={stepPath('dates')} className="text-body-s-medium text-fg underline">
                {t('payment.changeDates')}
              </Link>
            ) : (
              <Button variant="secondary" size="sm" onClick={session.retry}>
                {t('actions.retry', { ns: 'common' })}
              </Button>
            )}
          </div>
        )}

        {canPay && session.status === 'expired' && (
          <div role="alert" className="flex flex-col items-start gap-4">
            <InlineStatus tone="danger" text={t('payment.expired')} />
            <Button variant="primary" size="sm" onClick={session.renew}>
              {t('payment.holdAgain')}
            </Button>
          </div>
        )}

        {canPay && session.status === 'ready' && stripe && (
          <Elements
            key={`${session.checkout.clientSecret}:${theme}`}
            stripe={stripe}
            options={{
              clientSecret: session.checkout.clientSecret,
              appearance: stripeAppearance(theme),
              locale: lang === 'fr' ? 'fr' : 'en-GB',
              fonts: STRIPE_FONTS,
            }}
          >
            <PaymentForm checkout={session.checkout} nowMs={nowMs} />
          </Elements>
        )}
      </section>
      <p className="text-caption text-fg-secondary">{t('payment.testMode')}</p>
    </div>
  );
}

function errorKey(code: string): 'unavailable' | 'invalid' | 'session' | 'generic' {
  if (code === 'car_unavailable') return 'unavailable';
  if (code === 'unauthorized') return 'session';
  if (['invalid_request', 'invalid_booking', 'outside_opening_hours', 'pickup_in_past', 'invalid_dates', 'drivers_mismatch', 'licence_expired', 'unknown_extra'].includes(code)) {
    return 'invalid';
  }
  return 'generic';
}
