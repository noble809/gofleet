import { CalendarPlus, CheckCircle2, Clock3, IdCard, Loader2, Mail, MapPin, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { ButtonLink } from '@/components/ButtonLink';
import { CarVisual } from '@/components/CarVisual';
import { StatusBadge } from '@/components/StatusBadge';
import type { BookingView } from '@/lib/api/bookings';
import { carName } from '@/lib/car';
import { formatDateTime, formatLongDate, formatPrice } from '@/lib/format';
import { buildIcs } from '@/lib/ics';
import { useLang } from '@/i18n/useLang';

interface BookingDetailsProps {
  booking: BookingView;
  /** Polling ran out while still pending. */
  stillPending?: boolean;
}

/** Booking confirmed (screen 09): reference, next steps, receipt line, add to calendar. */
export function BookingDetails({ booking, stillPending = false }: BookingDetailsProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const tz = booking.branch.timezone;
  const name = carName(booking.car);
  const place =
    booking.pickupType === 'delivery' && booking.deliveryAddress
      ? t('confirmation.deliveredTo', { address: booking.deliveryAddress })
      : booking.branch.name;

  function addToCalendar() {
    const ics = buildIcs({
      uid: `${booking.reference}@gofleet`,
      title: `GoFleet — ${name} (${booking.reference})`,
      start: booking.pickupAt,
      end: booking.returnAt,
      location: place,
      description: t('confirmation.calendarNote', { reference: booking.reference }),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${booking.reference}.ics` });
    a.click();
    URL.revokeObjectURL(url);
  }

  const amount = formatPrice(booking.total, booking.currency, lang, { exact: true });
  function cancelledBody() {
    if (booking.refundStatus === 'refunded' && booking.refundedAt) {
      return t('confirmation.cancelledRefunded', { amount, date: formatLongDate(booking.refundedAt, lang, tz) });
    }
    if (booking.refundStatus === 'due') return t('confirmation.cancelledRefundDue', { amount });
    return t('confirmation.cancelledBody');
  }

  const heading = {
    pending: { Icon: Loader2, tone: 'text-fg-accent', spin: true, title: t('confirmation.pendingTitle'), body: stillPending ? t('confirmation.pendingSlow') : t('confirmation.pendingBody') },
    cancelled: { Icon: XCircle, tone: 'text-status-danger', spin: false, title: t('confirmation.cancelledTitle'), body: cancelledBody() },
  }[booking.status as 'pending' | 'cancelled'] ?? {
    Icon: CheckCircle2,
    tone: 'text-status-success',
    spin: false,
    title: t('confirmation.confirmedTitle'),
    body: t('confirmation.confirmedBody'),
  };

  const confirmed = booking.status !== 'pending' && booking.status !== 'cancelled';
  const cancelled = booking.status === 'cancelled';

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4" aria-live="polite">
        <heading.Icon aria-hidden className={`size-10 ${heading.tone} ${heading.spin ? 'animate-spin' : ''}`} strokeWidth={1.5} />
        <h1 className="text-heading-l text-fg lg:text-display-l">{heading.title}</h1>
        <p className="max-w-2xl text-body-l text-fg-secondary">{heading.body}</p>
        <div className="flex flex-wrap items-center gap-3">
          <p className="rounded-control border border-divider bg-surface px-4 py-2.5 text-body-m text-fg">
            {t('confirmation.reference')} <strong className="font-semibold tracking-wide">{booking.reference}</strong>
          </p>
          <StatusBadge status={booking.status} />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <section aria-labelledby={cancelled ? undefined : 'next-steps'} className="flex flex-col gap-5">
          {/* A cancelled booking has no next steps (licence, pick-up…). */}
          {!cancelled && (
            <>
              <h2 id="next-steps" className="text-heading-m text-fg">
                {t('confirmation.nextTitle')}
              </h2>
              <ol className="flex flex-col gap-4">
                {[
                  { Icon: Mail, text: t('confirmation.nextEmail') },
                  { Icon: IdCard, text: t('confirmation.nextLicence') },
                  {
                    Icon: booking.pickupType === 'delivery' ? MapPin : Clock3,
                    text:
                      booking.pickupType === 'delivery'
                        ? t('confirmation.nextDelivery', { time: formatDateTime(booking.pickupAt, lang, tz) })
                        : t('confirmation.nextCollect', { branch: booking.branch.name, time: formatDateTime(booking.pickupAt, lang, tz) }),
                  },
                ].map(({ Icon, text }, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-card border border-divider bg-surface p-4 text-body-m text-fg">
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.75} />
                    {text}
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className="flex flex-wrap gap-3">
            {confirmed && (
              <Button variant="secondary" onClick={addToCalendar}>
                <CalendarPlus aria-hidden className="size-4" strokeWidth={1.75} />
                {t('confirmation.addToCalendar')}
              </Button>
            )}
            {/* TODO(accounts milestone): "Manage booking" → /:lang/account/bookings */}
            <ButtonLink to={`/${lang}`} variant="ghost">
              {t('notFound.cta', { ns: 'common' })}
            </ButtonLink>
          </div>
        </section>

        <aside className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-6 shadow-card">
          <CarVisual body={booking.car.category} rounded="md" />
          <h2 className="text-heading-m text-fg">{name}</h2>
          <dl className="flex flex-col gap-3 border-t border-divider pt-4 text-body-s">
            {[
              [t('summary.place'), place],
              [t('summary.pickup'), formatDateTime(booking.pickupAt, lang, tz)],
              [t('summary.return'), formatDateTime(booking.returnAt, lang, tz)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-fg-secondary">{label}</dt>
                <dd className="text-right text-fg">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-baseline justify-between gap-4 border-t border-divider pt-4">
            <span className="text-title text-fg">
              {confirmed ? t('confirmation.paid') : booking.refundStatus === 'refunded' ? t('confirmation.refunded') : t('summary.total')}
            </span>
            <span className="text-price-l text-fg">{amount}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
