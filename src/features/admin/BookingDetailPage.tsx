import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { StatusBadge } from '@/components/StatusBadge';
import { Step, type StepState } from '@/components/Step';
import { adminApi } from '@/lib/api/admin';
import { AdminError } from '@/lib/api/adminErrors';
import { carName } from '@/lib/car';
import { formatDateTime, formatPrice } from '@/lib/format';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import type { AdminBookingDetail, LicenceStatus } from '@/types/admin';
import type { BookingStatus } from '@/types/domain';
import { LicencePanel } from './LicencePanel';
import { StatusActions } from './StatusActions';
import { useAdminBooking } from './useAdminData';

/** Codes written to bookings.cancelled_reason (migrations, stripe-webhook, admin). */
const CANCEL_REASONS = ['staff', 'customer_request', 'hold_expired', 'replaced', 'payment_cancelled', 'payment_setup_failed', 'amount_mismatch'] as const;
const isCancelReason = (code: string): code is (typeof CANCEL_REASONS)[number] => (CANCEL_REASONS as readonly string[]).includes(code);

const ORDER: BookingStatus[] = ['confirmed', 'out_for_delivery', 'picked_up', 'returned'];

function progress(b: AdminBookingDetail): Array<{ key: string; state: StepState }> {
  const steps = ORDER.filter((s) => s !== 'out_for_delivery' || b.pickupType === 'delivery');
  const current = b.status === 'pending' ? -1 : steps.indexOf(b.status);
  return [
    { key: 'booked', state: 'done' as StepState },
    ...steps.map((s, i) => ({
      key: s === 'confirmed' ? 'paid' : s,
      state: (i < current || (i === current && s === 'returned') ? 'done' : i === current ? 'current' : 'upcoming') as StepState,
    })),
  ];
}

/** Screen 17 — booking detail: progress, customer, drivers + licence check, payment, actions. */
export function BookingDetailPage() {
  const { t } = useTranslation('admin');
  const { ref = '' } = useParams();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const booking = useAdminBooking(ref, version);
  useDocumentTitle(t('meta', { page: ref.toUpperCase() }));

  async function run(action: () => Promise<void>, done = t('detail.updated')) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ tone: 'success', text: done });
    } catch (error) {
      setMessage({ tone: 'danger', text: t(`errors.${error instanceof AdminError ? error.code : 'generic'}`) });
    } finally {
      // Reload either way: a failed refund still cancelled the booking.
      setVersion((v) => v + 1);
      setBusy(false);
    }
  }

  const back = (
    <Link to="/admin/bookings" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-body-s-medium text-fg-secondary hover:text-fg">
      <ArrowLeft aria-hidden className="size-4" strokeWidth={1.75} />
      {t('detail.back')}
    </Link>
  );

  const current = booking.data ?? booking.stale;
  if (booking.status === 'loading' && !current) {
    return <div className="h-96 animate-pulse rounded-card bg-subtle" aria-busy="true" />;
  }
  if (booking.status === 'error' || !current) {
    return (
      <div className="flex flex-col items-start gap-4">
        {back}
        <InlineStatus tone="danger" text={booking.status === 'error' ? t('errors.load') : t('detail.notFound')} />
      </div>
    );
  }

  const b = current;
  const cancelReason = (code: string) =>
    isCancelReason(code) ? t(`detail.reasons.${code}`) : code.replace(/_/g, ' ');
  const tz = b.branch.timezone;
  const money = (amount: number) => formatPrice(amount, b.currency, 'en', { exact: true });

  return (
    <div className="flex flex-col gap-6">
      {back}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-overline text-fg-accent">{carName(b.car)}</p>
          <h1 className="text-heading-l tracking-wide text-fg">{b.reference}</h1>
        </div>
        <StatusBadge status={b.status} />
      </header>

      <div aria-live="polite">{message && <InlineStatus tone={message.tone} text={message.text} />}</div>

      {b.status !== 'cancelled' && (
      <nav aria-label={t('detail.progress')} className="overflow-x-auto rounded-card border border-divider bg-surface p-5">
        <ol className="flex min-w-max items-center gap-3">
          {progress(b).map((step, i, all) => (
            <li key={step.key} className="flex items-center gap-3">
              <Step state={step.state} number={i + 1} label={t(`steps.${step.key as 'booked'}`)} />
              {i < all.length - 1 && <span aria-hidden className={`h-px w-10 ${step.state === 'done' ? 'bg-accent' : 'bg-divider'}`} />}
            </li>
          ))}
        </ol>
      </nav>
      )}

      <div className="grid gap-6 @5xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="customer-title" className="rounded-card border border-divider bg-surface p-6">
            <h2 id="customer-title" className="mb-4 text-heading-s text-fg">
              {t('detail.customer')}
            </h2>
            <dl className="grid gap-x-8 gap-y-3 text-body-s @2xl:grid-cols-2">
              {[
                [t('detail.customer'), b.contactName],
                [t('detail.email'), b.contactEmail],
                [t('detail.phone'), b.contactPhone ?? '—'],
                [t('detail.language'), b.locale === 'fr' ? 'Français' : 'English'],
                [t('detail.pickupAt'), formatDateTime(b.pickupAt, 'en', tz)],
                [t('detail.returnAt'), formatDateTime(b.returnAt, 'en', tz)],
                [t('detail.place'), b.pickupType === 'delivery' && b.deliveryAddress ? t('detail.deliveryTo', { address: b.deliveryAddress }) : b.branch.name],
                [t('detail.created'), formatDateTime(b.createdAt, 'en', tz)],
                ...(b.cancelledReason ? [[t('detail.reason'), cancelReason(b.cancelledReason)]] : []),
                ...(b.status === 'pending' && b.holdExpiresAt ? [['', t('detail.holdExpires', { time: formatDateTime(b.holdExpiresAt, 'en', tz) })]] : []),
              ].map(([label, value]) => (
                <div key={`${label}${value}`} className="flex flex-col gap-0.5">
                  <dt className="text-caption text-fg-secondary">{label}</dt>
                  <dd className="break-words text-fg">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <LicencePanel
            booking={b}
            busy={busy}
            onSetLicence={(status: LicenceStatus) => run(() => adminApi.setLicenceStatus(b.id, status))}
          />
        </div>

        <div className="flex flex-col gap-6">
          <StatusActions
            booking={b}
            busy={busy}
            onChange={(status) =>
              status === 'cancelled'
                ? run(() => adminApi.cancelBooking(b.id), b.paidAt ? t('detail.cancelledRefunded') : t('detail.cancelled'))
                : run(() => adminApi.setStatus(b.id, status))
            }
          />

          <section aria-labelledby="payment-title" className="flex flex-col gap-3 rounded-card border border-divider bg-surface p-6 text-body-s">
            <h2 id="payment-title" className="text-heading-s text-fg">
              {t('detail.payment')}
            </h2>
            <dl className="flex flex-col gap-2">
              <div className="flex justify-between gap-4">
                <dt className="text-fg-secondary">{t('detail.rental', { days: b.days, price: money(b.dailyPrice) })}</dt>
                <dd className="text-fg">{money(b.dailyPrice * b.days)}</dd>
              </div>
              {b.extras.map((e) => (
                <div key={e.code} className="flex justify-between gap-4">
                  <dt className="text-fg-secondary">
                    {e.name}
                    {e.quantity > 1 ? ` × ${e.quantity}` : ''}
                  </dt>
                  <dd className="text-fg">{money(e.lineTotal)}</dd>
                </div>
              ))}
              {b.deliveryFee > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-fg-secondary">{t('detail.deliveryFee')}</dt>
                  <dd className="text-fg">{money(b.deliveryFee)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 border-t border-divider pt-2">
                <dt className="text-title text-fg">{t('detail.total')}</dt>
                <dd className="text-title text-fg">{money(b.total)}</dd>
              </div>
            </dl>
            <p className="text-fg-secondary">
              {b.paidAt ? `${t('detail.paidAt')} ${formatDateTime(b.paidAt, 'en', tz)}` : t('detail.notPaid')}
            </p>
            {b.refundStatus === 'refunded' && b.refundedAt && (
              <p className="font-semibold text-fg">{t('detail.refunded', { amount: money(b.total), date: formatDateTime(b.refundedAt, 'en', tz) })}</p>
            )}
            {b.refundStatus === 'due' && (
              <div className="flex flex-col items-start gap-3">
                <InlineStatus tone="danger" text={t('detail.refundDue', { amount: money(b.total) })} />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => adminApi.cancelBooking(b.id), t('detail.cancelledRefunded'))}
                >
                  {t('detail.retryRefund')}
                </Button>
              </div>
            )}
            {b.stripePaymentId && (
              <p className="break-all text-caption text-fg-secondary">
                {t('detail.stripe')}: <code>{b.stripePaymentId}</code>
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
