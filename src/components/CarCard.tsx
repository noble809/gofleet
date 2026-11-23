import { Gauge, MapPin, Users, Zap, Fuel as FuelIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { carName } from '@/lib/car';
import { formatNumber, formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import type { CarListing } from '@/types/domain';
import { buttonClasses } from './buttonStyles';
import { CarVisual } from './CarVisual';

interface CarCardProps {
  car: CarListing;
  /** Link target; defaults to the car detail page. */
  to?: string;
  /** Heading level for the car name, to fit the page outline. */
  headingLevel?: 'h2' | 'h3';
}

/**
 * Car card — visual, category overline, name, spec row, divider, price + "View car".
 * The whole card is clickable through one stretched link (a single tab stop).
 * The spec row wraps rather than hiding specs (French is longer).
 */
export function CarCard({ car, to, headingLevel: Heading = 'h3' }: CarCardProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const name = carName(car);
  const EnergyIcon = car.fuel === 'electric' ? Zap : FuelIcon;

  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-card border border-divider bg-surface shadow-card transition-shadow hover:shadow-floating">
      <CarVisual body={car.category} photo={car.photos[0]} rounded="none" />
      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="flex flex-col gap-1">
          <p className="text-overline text-fg-accent">{t(`category.${car.category}`)}</p>
          <Heading className="text-heading-s text-fg">
            <Link
              to={to ?? `/${lang}/fleet/${car.slug}`}
              className="rounded-sm after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
            >
              {name}
            </Link>
          </Heading>
          <p className="flex items-center gap-1.5 text-body-s text-fg-secondary">
            <MapPin aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
            {car.branch.name}
          </p>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-body-s text-fg-secondary">
          <li className="flex items-center gap-1.5">
            <Users aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            {t('specs.seats', { count: car.seats })}
          </li>
          <li className="flex items-center gap-1.5">
            <Gauge aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            {t(`transmission.${car.transmission}`)}
          </li>
          <li className="flex items-center gap-1.5">
            <EnergyIcon aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            {car.rangeKm
              ? t('specs.range', { range: formatNumber(car.rangeKm, lang) })
              : t(`fuel.${car.fuel}`)}
          </li>
        </ul>

        <div className="mt-auto flex items-end justify-between gap-4 border-t border-divider pt-4">
          <p className="flex items-baseline gap-1.5">
            <span className="text-price-l text-fg">{formatPrice(car.dailyPrice, car.currency, lang)}</span>
            <span className="text-body-s text-fg-secondary">{t('price.perDay')}</span>
          </p>
          <span aria-hidden className={`${buttonClasses('secondary', 'sm')} group-hover:bg-subtle`}>
            {t('actions.viewCar')}
          </span>
        </div>
      </div>
    </article>
  );
}
