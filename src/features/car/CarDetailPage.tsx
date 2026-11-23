import {
  Armchair,
  BatteryCharging,
  Briefcase,
  CalendarRange,
  Car as CarIcon,
  Check,
  ChevronRight,
  DoorOpen,
  Fuel as FuelIcon,
  Gauge,
  MapPin,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { ButtonLink } from '@/components/ButtonLink';
import { CarVisual } from '@/components/CarVisual';
import { carName, localized } from '@/lib/car';
import { formatNumber, formatPrice } from '@/lib/format';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useLang } from '@/i18n/useLang';
import { useExtras } from '../booking/useExtras';
import { BookingCard } from './BookingCard';
import { useCarListing } from './useCarListing';

const GALLERY = ['exterior', 'interior', 'boot', 'dashboard', 'view360'] as const;

// The last spec stretches to fill its row, so the grid never shows an empty cell
// (2 columns on mobile, 4 from tablet). Static class names for Tailwind.
const SPAN_MOBILE = { 1: 'col-span-1', 2: 'col-span-2' } as const;
const SPAN_TABLET = { 1: 'sm:col-span-1', 2: 'sm:col-span-2', 3: 'sm:col-span-3', 4: 'sm:col-span-4' } as const;
function lastSpecSpan(count: number): string {
  const mobile = (2 - ((count - 1) % 2)) as 1 | 2;
  const tablet = (4 - ((count - 1) % 4)) as 1 | 2 | 3 | 4;
  return `${SPAN_MOBILE[mobile]} ${SPAN_TABLET[tablet]}`;
}

export function CarDetailPage() {
  const { t } = useTranslation('car');
  const lang = useLang();
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const listing = useCarListing(slug);
  const car = listing.data ?? null;
  const extras = useExtras(car?.currency ?? 'GBP');
  const basic = extras.data?.find((e) => e.code === 'protection_basic' && e.currency === car?.currency);
  useDocumentTitle(car ? `${carName(car)} — GoFleet` : 'GoFleet');

  const fleetLink = `/${lang}/fleet${params.size ? `?${params.toString()}` : ''}`;

  if (listing.status === 'loading') {
    return (
      <div className="page-container grid gap-12 py-10 lg:grid-cols-[1fr_400px] lg:py-16" aria-busy="true">
        <div className="flex flex-col gap-6">
          <div className="aspect-video animate-pulse rounded-lg bg-subtle" />
          <div className="h-14 w-2/3 animate-pulse rounded-control bg-subtle" />
        </div>
        <div className="h-[32rem] animate-pulse rounded-lg bg-subtle" />
      </div>
    );
  }

  if (listing.status === 'error' || !car) {
    return (
      <section className="page-container flex flex-col items-start gap-4 py-24">
        <h1 className="text-heading-l text-fg">{listing.status === 'error' ? t('state.error', { ns: 'common' }) : t('notFound.title')}</h1>
        {listing.status !== 'error' && <p className="text-body-l text-fg-secondary">{t('notFound.body')}</p>}
        <ButtonLink to={`/${lang}/fleet`} variant="primary">
          {t('notFound.cta')}
        </ButtonLink>
      </section>
    );
  }

  const name = carName(car);
  const specs: Array<{ icon: ReactNode; label: string; value: string }> = [
    { icon: <CarIcon />, label: t('specs.category'), value: t(`category.${car.category}`, { ns: 'common' }) },
    { icon: <Armchair />, label: t('specs.seats'), value: formatNumber(car.seats, lang) },
    { icon: <DoorOpen />, label: t('specs.doors'), value: formatNumber(car.doors, lang) },
    { icon: <Briefcase />, label: t('specs.luggage'), value: t('specs.bags', { ns: 'common', count: car.luggage }) },
    { icon: <Gauge />, label: t('specs.transmission'), value: t(`transmission.${car.transmission}`, { ns: 'common' }) },
    { icon: <FuelIcon />, label: t('specs.fuel'), value: t(`fuel.${car.fuel}`, { ns: 'common' }) },
    ...(car.rangeKm
      ? [{ icon: <BatteryCharging />, label: t('specs.range'), value: t('specs.rangeValue', { range: formatNumber(car.rangeKm, lang) }) }]
      : []),
    { icon: <CalendarRange />, label: t('specs.year'), value: String(car.year) },
  ];

  const included = [
    basic?.excess != null ? t('included.protection', { excess: formatPrice(basic.excess, car.currency, lang) }) : null,
    t('included.mileage'),
    t('included.assistance'),
    t('included.prepared'),
  ].filter((item): item is string => Boolean(item));

  return (
    <div className="page-container py-8 lg:py-12">
      <nav aria-label={t('breadcrumb')} className="mb-8">
        <ol className="flex flex-wrap items-center gap-1.5 text-body-s text-fg-secondary">
          <li>
            <Link to={fleetLink} className="rounded-sm hover:text-fg hover:underline">
              {t('nav.fleet', { ns: 'common' })}
            </Link>
          </li>
          <li aria-hidden>
            <ChevronRight className="size-3.5" strokeWidth={1.75} />
          </li>
          <li aria-current="page" className="text-fg">
            {name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-12 lg:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-label={t('gallery.label')} className="flex flex-col gap-3">
            <CarVisual
              body={car.category}
              photo={car.photos[0]}
              rounded="lg"
              alt={t('placeholderArt', { ns: 'common', name })}
            />
            {/* Placeholder thumbnails until each car has a photo set (DESIGN.md §8). */}
            <ul className="grid grid-cols-5 gap-2 sm:gap-3">
              {GALLERY.map((view) => (
                <li key={view} className="flex flex-col gap-1.5">
                  <CarVisual body={car.category} rounded="md" className="opacity-70" />
                  <span className="text-center text-caption break-words text-fg-secondary">{t(`gallery.${view}`)}</span>
                </li>
              ))}
            </ul>
            <p className="text-caption text-fg-tertiary">{t('gallery.comingSoon')}</p>
          </section>

          <header className="flex flex-col gap-3">
            <p className="text-overline text-fg-accent">{t(`category.${car.category}`, { ns: 'common' })}</p>
            <h1 className="text-heading-l text-fg lg:text-display-l">{name}</h1>
            <p className="flex items-center gap-2 text-body-m text-fg-secondary">
              <MapPin aria-hidden className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
              {t('branchLine', { branch: car.branch.name })}
            </p>
          </header>

          <section aria-labelledby="car-specs" className="flex flex-col gap-5">
            <h2 id="car-specs" className="text-heading-m text-fg">
              {t('specs.title')}
            </h2>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-divider bg-divider sm:grid-cols-4">
              {specs.map((spec, i) => (
                <div
                  key={spec.label}
                  className={`flex flex-col gap-2 bg-surface p-5 ${i === specs.length - 1 ? lastSpecSpan(specs.length) : ''}`}
                >
                  <span aria-hidden className="text-accent [&>svg]:size-5 [&>svg]:stroke-[1.75]">
                    {spec.icon}
                  </span>
                  <dt className="text-caption text-fg-secondary">{spec.label}</dt>
                  <dd className="text-title text-fg">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="car-about" className="flex flex-col gap-4">
            <h2 id="car-about" className="text-heading-m text-fg">
              {t('about')}
            </h2>
            <p className="max-w-2xl text-body-l text-fg-secondary">{localized(lang, car.descriptionEn, car.descriptionFr)}</p>
          </section>

          <section aria-labelledby="car-included" className="flex flex-col gap-4 rounded-card bg-accent-soft p-6 sm:p-8">
            <h2 id="car-included" className="text-heading-s text-fg">
              {t('included.title')}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {included.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-body-m text-fg">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-status-success" strokeWidth={2} />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <BookingCard key={car.id} car={car} />
        </div>
      </div>
    </div>
  );
}
