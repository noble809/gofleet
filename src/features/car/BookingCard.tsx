import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/ButtonLink';
import { InlineStatus } from '@/components/InlineStatus';
import { isWallTime, joinWallTime, todayIn, wallClock, wallDate, wallTimeToUtc } from '@/lib/dates';
import { formatPrice } from '@/lib/format';
import { quote, rentalDays } from '@/lib/pricing';
import { useNow } from '@/lib/useNow';
import { useLang } from '@/i18n/useLang';
import type { CarListing } from '@/types/domain';
import { DateTimeField } from '../search/DateTimeField';
import { defaultDates, parseSearch, timeSlots, toSearchParams } from '../search/searchParams';
import { useAvailability } from './useAvailability';

interface BookingCardProps {
  car: CarListing;
}

/**
 * Right-hand booking card on the car page: daily price, dates, a live availability
 * check and the rental estimate. Extras and the full total come in the booking steps;
 * the server recalculates everything at checkout.
 */
export function BookingCard({ car }: BookingCardProps) {
  const { t } = useTranslation('car');
  const lang = useLang();
  const tz = car.branch.timezone;
  const [params, setParams] = useSearchParams();
  const search = parseSearch(params);
  const initial = search.from && search.to ? { from: search.from, to: search.to } : defaultDates(tz);

  const [fromDate, setFromDate] = useState(wallDate(initial.from));
  const [fromTime, setFromTime] = useState(wallClock(initial.from));
  const [toDate, setToDate] = useState(wallDate(initial.to));
  const [toTime, setToTime] = useState(wallClock(initial.to));

  const from = joinWallTime(fromDate, fromTime);
  const to = joinWallTime(toDate, toTime);
  const datesValid = isWallTime(from) && isWallTime(to) && to > from;
  const period = datesValid ? { from: wallTimeToUtc(from, tz), to: wallTimeToUtc(to, tz) } : null;
  const now = useNow();
  const inFuture = period ? period.from.getTime() > now : false;
  const availability = useAvailability(car.id, period && inFuture ? period : null);

  const days = datesValid ? rentalDays(from, to) : null;
  const estimate = days ? quote({ currency: car.currency, dailyPrice: car.dailyPrice, days }) : null;

  // Keep the URL in step so a reload or shared link keeps the dates.
  function commit(next: { fromDate?: string; fromTime?: string; toDate?: string; toTime?: string }) {
    const f = joinWallTime(next.fromDate ?? fromDate, next.fromTime ?? fromTime);
    const tt = joinWallTime(next.toDate ?? toDate, next.toTime ?? toTime);
    if (isWallTime(f) && isWallTime(tt) && tt > f) {
      setParams(toSearchParams({ ...search, from: f, to: tt }), { replace: true, preventScrollReset: true });
    }
  }

  const bookingQuery = toSearchParams({ mode: search.mode, branch: car.branch.slug, from, to }).toString();
  const canContinue = availability.status === 'success' && availability.data === true;
  const slots = timeSlots();
  const today = todayIn(tz);

  let status: ReactNode;
  if (!datesValid) {
    status = <InlineStatus tone="danger" text={t('search.errors.order', { ns: 'home' })} />;
  } else if (!inFuture) {
    status = <InlineStatus tone="danger" text={t('search.errors.past', { ns: 'home' })} />;
  } else if (availability.status === 'loading') {
    status = <InlineStatus tone="neutral" text={t('booking.checking')} />;
  } else if (availability.status === 'error') {
    status = <InlineStatus tone="danger" text={t('state.error', { ns: 'common' })} />;
  } else if (availability.data) {
    status = <InlineStatus tone="success" text={t('booking.available')} />;
  } else {
    status = <InlineStatus tone="danger" text={t('booking.unavailable')} />;
  }

  return (
    <section
      aria-labelledby="booking-card-title"
      className="flex flex-col gap-6 rounded-lg border border-divider bg-surface p-6 shadow-floating sm:p-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="booking-card-title" className="text-heading-s text-fg">
          {t('booking.title')}
        </h2>
        <p className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-price-l text-fg">{formatPrice(car.dailyPrice, car.currency, lang)}</span>
          <span className="text-body-s text-fg-secondary">{t('booking.perDay')}</span>
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <DateTimeField
          legend={t('booking.pickup')}
          dateLabel={t('search.pickupDate', { ns: 'home' })}
          timeLabel={t('search.pickupTime', { ns: 'home' })}
          date={fromDate}
          time={fromTime}
          min={today}
          slots={slots}
          onDate={(v) => {
            setFromDate(v);
            commit({ fromDate: v });
          }}
          onTime={(v) => {
            setFromTime(v);
            commit({ fromTime: v });
          }}
        />
        <DateTimeField
          legend={t('booking.return')}
          dateLabel={t('search.returnDate', { ns: 'home' })}
          timeLabel={t('search.returnTime', { ns: 'home' })}
          date={toDate}
          time={toTime}
          min={fromDate || today}
          slots={slots}
          onDate={(v) => {
            setToDate(v);
            commit({ toDate: v });
          }}
          onTime={(v) => {
            setToTime(v);
            commit({ toTime: v });
          }}
        />
      </div>

      <div aria-live="polite">{status}</div>

      {estimate && (
        <dl className="flex flex-col gap-3 border-t border-divider pt-5 text-body-s">
          <div className="flex justify-between gap-4 text-fg-secondary">
            <dt>
              {t('booking.rental', {
                days: t('price.days', { ns: 'common', count: estimate.days }),
                price: formatPrice(car.dailyPrice, car.currency, lang),
              })}
            </dt>
            <dd className="text-fg">{formatPrice(estimate.total, car.currency, lang)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-divider pt-3">
            <dt className="text-title text-fg">{t('booking.estimate')}</dt>
            <dd className="text-title text-fg">{formatPrice(estimate.total, car.currency, lang, { exact: true })}</dd>
          </div>
          <p className="text-caption text-fg-secondary">{t('booking.extrasLater')}</p>
        </dl>
      )}

      {/* TODO(booking milestone): /:lang/book/:car/dates is the next screen to build. */}
      <ButtonLink
        to={`/${lang}/book/${car.slug}/dates?${bookingQuery}`}
        variant="gold"
        fullWidth
        aria-disabled={!canContinue}
        tabIndex={canContinue ? undefined : -1}
        onClick={(e) => !canContinue && e.preventDefault()}
      >
        {t('booking.cta')}
      </ButtonLink>
    </section>
  );
}
