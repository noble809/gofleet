import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { carName, localized } from '@/lib/car';
import { formatDateTime, formatPrice } from '@/lib/format';
import type { Quote } from '@/lib/pricing';
import { useLang } from '@/i18n/useLang';
import type { CarListing, Extra } from '@/types/domain';
import { CarVisual } from './CarVisual';

interface BookingSummaryProps {
  car: CarListing;
  /** Branch name or delivery address. */
  place: string;
  pickupAt: Date | null;
  returnAt: Date | null;
  quote: Quote | null;
  extras: readonly Extra[];
  /** Step 1 shows only the rental line (DESIGN.md §6). */
  rentalOnly?: boolean;
}

/** Booking summary — 400px card: car, place, dates, duration, line items, total, Stripe note. */
export function BookingSummary({ car, place, pickupAt, returnAt, quote, extras, rentalOnly = false }: BookingSummaryProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const tz = car.branch.timezone;
  const names = new Map(extras.map((e) => [e.code, localized(lang, e.nameEn, e.nameFr)]));
  const price = (amount: number) => formatPrice(amount, car.currency, lang);

  const lines = (quote?.lines ?? []).filter((l) => !rentalOnly || l.kind === 'rental');
  const total = rentalOnly ? lines.reduce((sum, l) => sum + l.total, 0) : (quote?.total ?? 0);

  function lineLabel(line: Quote['lines'][number]): string {
    switch (line.kind) {
      case 'rental':
        return t('summary.rental', { days: t('price.days', { ns: 'common', count: line.days ?? 0 }), price: price(line.unitPrice) });
      case 'delivery':
        return t('summary.delivery');
      case 'protection':
        return t('summary.protection', { name: names.get(line.code) ?? line.code });
      default: {
        const name = names.get(line.code) ?? line.code;
        return line.quantity > 1 ? `${name} × ${line.quantity}` : name;
      }
    }
  }

  return (
    <aside
      aria-labelledby="booking-summary-title"
      className="flex flex-col gap-5 rounded-card border border-divider bg-surface p-6 shadow-card"
    >
      <CarVisual body={car.category} photo={car.photos[0]} rounded="md" />
      <div className="flex flex-col gap-1">
        <p className="text-overline text-fg-accent">{t(`category.${car.category}`, { ns: 'common' })}</p>
        <h2 id="booking-summary-title" className="text-heading-m text-fg">
          {carName(car)}
        </h2>
      </div>

      <dl className="flex flex-col gap-3 border-t border-divider pt-4 text-body-s">
        <div className="flex justify-between gap-4">
          <dt className="text-fg-secondary">{t('summary.place')}</dt>
          <dd className="text-right text-fg">{place}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-fg-secondary">{t('summary.pickup')}</dt>
          <dd className="text-right text-fg">{pickupAt ? formatDateTime(pickupAt, lang, tz) : '—'}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-fg-secondary">{t('summary.return')}</dt>
          <dd className="text-right text-fg">{returnAt ? formatDateTime(returnAt, lang, tz) : '—'}</dd>
        </div>
        {quote && (
          <div className="flex justify-between gap-4">
            <dt className="text-fg-secondary">{t('summary.duration')}</dt>
            <dd className="text-right text-fg">{t('price.days', { ns: 'common', count: quote.days })}</dd>
          </div>
        )}
      </dl>

      {lines.length > 0 && (
        <dl className="flex flex-col gap-3 border-t border-divider pt-4 text-body-s">
          {lines.map((line) => (
            <div key={line.code} className="flex justify-between gap-4">
              <dt className="text-fg-secondary">{lineLabel(line)}</dt>
              <dd className="text-right text-fg">{line.total === 0 ? t('summary.included') : price(line.total)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="flex items-baseline justify-between gap-4 border-t border-divider pt-4">
        <span className="text-title text-fg">{t('summary.total')}</span>
        <span className="text-price-l text-fg">{quote ? formatPrice(total, car.currency, lang, { exact: true }) : '—'}</span>
      </div>
      <p className="-mt-2 text-caption text-fg-secondary">{rentalOnly ? t('summary.extrasNext') : t('summary.vat')}</p>

      <p className="flex items-center gap-2 rounded-control bg-subtle px-3 py-2.5 text-caption text-fg-secondary">
        <Lock aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
        {t('summary.stripe')}
      </p>
    </aside>
  );
}
