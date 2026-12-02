import { ChevronRight, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CarVisual } from '@/components/CarVisual';
import { StatusBadge } from '@/components/StatusBadge';
import type { MyBooking } from '@/lib/api/account';
import { carName } from '@/lib/car';
import { formatDateTime, formatPrice } from '@/lib/format';
import { carPhotos } from '@/lib/images';
import { useLang } from '@/i18n/useLang';

/** One booking in "My bookings". The whole card links to the booking page. */
export function MyBookingCard({ booking }: { booking: MyBooking }) {
  const { t } = useTranslation('account');
  const lang = useLang();
  const tz = booking.branch.timezone;
  const place =
    booking.pickupType === 'delivery' && booking.deliveryAddress
      ? t('bookings.deliveredTo', { address: booking.deliveryAddress })
      : booking.branch.name;

  return (
    <article className="group relative grid grid-cols-[5.5rem_1fr] items-start gap-4 rounded-card border border-divider bg-surface p-4 transition-shadow hover:shadow-card sm:flex sm:items-center sm:p-5">
      <CarVisual body={booking.car.category} photo={carPhotos(booking.car.slug)[0]} rounded="md" className="w-full shrink-0 sm:w-40" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-heading-s text-fg">
            <Link
              to={`/${lang}/booking/${booking.reference}`}
              aria-label={t('bookings.view', { reference: booking.reference })}
              className="rounded-sm after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
            >
              {carName(booking.car)}
            </Link>
          </h3>
          <StatusBadge status={booking.status} />
        </div>
        <p className="text-body-s text-fg">
          {t('bookings.dates', {
            from: formatDateTime(booking.pickupAt, lang, tz),
            to: formatDateTime(booking.returnAt, lang, tz),
          })}
        </p>
        <p className="flex items-center gap-1.5 text-body-s text-fg-secondary">
          <MapPin aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
          {place}
        </p>
        <p className="text-caption tracking-wide text-fg-secondary">{booking.reference}</p>
      </div>
      <div className="col-span-2 flex items-center justify-between gap-4 border-t border-divider pt-3 sm:border-0 sm:pt-0 sm:flex-col sm:items-end">
        <span className="flex flex-col sm:items-end">
          <span className="text-title text-fg">{formatPrice(booking.total, booking.currency, lang, { exact: true })}</span>
          {booking.refundStatus === 'refunded' && <span className="text-caption text-fg-secondary">{t('bookings.refunded')}</span>}
        </span>
        <ChevronRight aria-hidden className="size-5 text-fg-secondary transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
      </div>
    </article>
  );
}
