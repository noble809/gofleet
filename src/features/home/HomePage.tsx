import { ArrowRight, Clock, LocateFixed, MapPin } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ButtonLink } from '@/components/ButtonLink';
import { CarCard } from '@/components/CarCard';
import { CarVisual } from '@/components/CarVisual';
import { formatPrice } from '@/lib/format';
import { categoryPhoto, deliveryPhoto, heroPhoto } from '@/lib/images';
import { LOCALES } from '@/lib/locale';
import type { MapFocus } from '@/lib/map';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useLang } from '@/i18n/useLang';
import { useAvailableCars } from '../fleet/useAvailableCars';
import { CATEGORIES } from '../search/searchParams';
import { SearchPanel } from '../search/SearchPanel';
import { useBranches } from '../search/useBranches';
import { LazyBranchMap } from './LazyBranchMap';

const STEPS = ['step1', 'step2', 'step3', 'step4'] as const;

export function HomePage() {
  const { t } = useTranslation('home');
  const lang = useLang();
  const market = LOCALES[lang];
  useDocumentTitle(t('meta.title'));

  const cars = useAvailableCars({ country: market.country });
  const branches = useBranches(market.country);
  const featured = [...(cars.data ?? [])].sort((a, b) => b.dailyPrice - a.dailyPrice).slice(0, 3);
  const deliveryBranch = branches.data?.[0];
  const carCounts = useMemo(() => {
    if (!cars.data) return undefined;
    const counts = new Map<string, number>();
    for (const car of cars.data) counts.set(car.branchId, (counts.get(car.branchId) ?? 0) + 1);
    return counts;
  }, [cars.data]);
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  // The page stays mounted when EN ⇄ FR switches market: drop a "Show on map" from the other one.
  const [focusMarket, setFocusMarket] = useState(market.country);
  if (focusMarket !== market.country) {
    setFocusMarket(market.country);
    setMapFocus(null);
  }
  const idPrefix = useId();

  return (
    <>
      {/* Hero: drop the photo in as src/assets/hero.jpg (lib/images.ts, DESIGN.md §8); a gold glow until then. */}
      <section className="relative isolate overflow-hidden bg-inverse pt-32 pb-12 text-fg-inverse lg:pt-44 lg:pb-16">
        {heroPhoto ? (
          <img src={heroPhoto} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        ) : (
          <div aria-hidden className="absolute inset-0 -z-10 bg-radial-[at_85%_35%] from-accent/30 via-inverse-raised/40 to-transparent to-70%" />
        )}
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-r from-hero-from to-hero-to" />

        <div className="page-container flex flex-col gap-10 lg:gap-14">
          <div className="flex max-w-3xl flex-col gap-5">
            <p className="text-overline text-fg-inverse-accent">{t('hero.overline')}</p>
            <h1 className="text-heading-l text-balance sm:text-display-l lg:text-display-xl">{t('hero.title')}</h1>
            <p className="max-w-xl text-body-l text-fg-inverse-secondary">{t('hero.subtitle')}</p>
          </div>
          <SearchPanel variant="hero" />
        </div>
      </section>

      {/* Categories */}
      <section aria-labelledby="home-categories" className="page-container py-16 lg:py-24">
        <header className="mb-10 flex flex-col gap-3">
          <p className="text-overline text-fg-accent">{t('categories.overline')}</p>
          <h2 id="home-categories" className="text-heading-l text-fg">
            {t('categories.title')}
          </h2>
        </header>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((category) => {
            const label = t(`category.${category}`, { ns: 'common' });
            return (
              <li key={category}>
                <Link
                  to={`/${lang}/fleet?category=${category}`}
                  className="group flex h-full flex-col overflow-hidden rounded-card border border-divider bg-surface transition-shadow hover:shadow-card"
                >
                  <CarVisual body={category} photo={categoryPhoto(category)} rounded="none" />
                  <div className="flex flex-1 flex-col gap-2 p-6">
                    <h3 className="text-heading-m text-fg">{label}</h3>
                    <p className="text-body-s text-fg-secondary">{t(`categories.${category}`)}</p>
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-s-medium text-fg">
                      {t('categories.explore', { category: label })}
                      <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={1.75} />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Featured cars */}
      <section aria-labelledby="home-featured" className="bg-subtle py-16 lg:py-24">
        <div className="page-container">
          <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3">
              <p className="text-overline text-fg-accent">{t('featured.overline')}</p>
              <h2 id="home-featured" className="text-heading-l text-fg">
                {t('featured.title')}
              </h2>
            </div>
            <ButtonLink to={`/${lang}/fleet`} variant="secondary" size="sm" className="self-start sm:self-auto">
              {t('featured.all')}
            </ButtonLink>
          </header>
          {cars.status === 'error' ? (
            <p className="text-body-m text-fg-secondary">{t('state.error', { ns: 'common' })}</p>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy={cars.status === 'loading'}>
              {cars.status === 'loading'
                ? [0, 1, 2].map((i) => (
                    <li key={i} className="h-[27rem] animate-pulse rounded-card bg-surface" />
                  ))
                : featured.map((car) => (
                    <li key={car.id} className="flex">
                      <CarCard car={car} />
                    </li>
                  ))}
            </ul>
          )}
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="home-how" className="page-container py-16 lg:py-24">
        <header className="mb-10 flex flex-col gap-3">
          <p className="text-overline text-fg-accent">{t('how.overline')}</p>
          <h2 id="home-how" className="text-heading-l text-fg">
            {t('how.title')}
          </h2>
        </header>
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step} className="flex flex-col gap-3 border-t border-divider pt-6">
              <span aria-hidden className="font-serif text-price-l text-fg-accent">
                0{i + 1}
              </span>
              <h3 className="text-heading-s text-fg">{t(`how.${step}.title`)}</h3>
              <p className="text-body-s text-fg-secondary">{t(`how.${step}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Delivery */}
      <section id="delivery" aria-labelledby="home-delivery" className="scroll-mt-8 bg-inverse py-16 text-fg-inverse lg:py-24">
        <div className="page-container grid items-center gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-5">
            <p className="text-overline text-fg-inverse-accent">{t('delivery.overline')}</p>
            <h2 id="home-delivery" className="text-heading-l lg:text-display-l">
              {t('delivery.title')}
            </h2>
            <p className="max-w-lg text-body-l text-fg-inverse-secondary">
              {t('delivery.body', {
                km: deliveryBranch?.deliveryRadiusKm ?? 25,
                fee: deliveryBranch ? formatPrice(deliveryBranch.deliveryFee, deliveryBranch.currency, lang) : '…',
              })}
            </p>
            <ButtonLink to={`/${lang}/fleet?mode=delivery`} variant="onDark" className="self-start">
              {t('delivery.cta')}
            </ButtonLink>
          </div>
          <CarVisual body="van" photo={deliveryPhoto} className="opacity-95" />
        </div>
      </section>

      {/* Locations */}
      <section id="locations" aria-labelledby="home-locations" className="page-container scroll-mt-8 py-16 lg:py-24">
        <header className="mb-10 flex flex-col gap-3">
          <p className="text-overline text-fg-accent">{t('locations.overline')}</p>
          <h2 id="home-locations" className="text-heading-l text-fg">
            {t('locations.title')}
          </h2>
        </header>
        <div className="grid gap-8 lg:grid-cols-12">
          {branches.data && branches.data.length > 0 && (
            <LazyBranchMap
              // A fresh map per market, so it opens framed on that country's branches.
              key={market.country}
              branches={branches.data}
              carCounts={carCounts}
              focus={mapFocus}
              className="lg:col-span-7"
            />
          )}
          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {branches.data?.map((branch) => {
              const count = carCounts?.get(branch.id);
              const headingId = `${idPrefix}-${branch.code}`;
              return (
                <li key={branch.id} className="flex flex-col gap-3 rounded-card border border-divider bg-surface p-6">
                  <h3 id={headingId} className="text-heading-s text-fg">
                    {branch.name}
                  </h3>
                  <p className="flex items-start gap-2 text-body-s text-fg-secondary">
                    <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.75} />
                    {branch.addressLine}, {branch.postcode} {branch.city}
                  </p>
                  <p className="flex items-center gap-2 text-body-s text-fg-secondary">
                    <Clock aria-hidden className="size-4 shrink-0 text-accent" strokeWidth={1.75} />
                    {t('locations.hours', { opens: branch.opensAt, closes: branch.closesAt })}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-x-6 pt-1">
                    {count !== undefined && (
                      <Link
                        to={`/${lang}/fleet?branch=${branch.slug}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-body-s-medium text-fg hover:underline"
                      >
                        {t('locations.carsAt', { count })}
                        <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
                      </Link>
                    )}
                    <button
                      type="button"
                      aria-describedby={headingId}
                      onClick={() => setMapFocus((prev) => ({ branchId: branch.id, seq: (prev?.seq ?? 0) + 1 }))}
                      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm text-body-s-medium text-fg-secondary hover:text-fg"
                    >
                      <LocateFixed aria-hidden className="size-4" strokeWidth={1.75} />
                      {t('locations.showOnMap')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
