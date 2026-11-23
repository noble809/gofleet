import { CalendarDays, MapPin, SlidersHorizontal, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/Button';
import { CarCard } from '@/components/CarCard';
import { Chip } from '@/components/Chip';
import { Select } from '@/components/Select';
import { formatDateTime } from '@/lib/format';
import { LOCALES } from '@/lib/locale';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useLang } from '@/i18n/useLang';
import { parseSearch, searchPeriod, SORT_KEYS, toSearchParams, type SortKey } from '../search/searchParams';
import { SearchPanel } from '../search/SearchPanel';
import { useBranches } from '../search/useBranches';
import { FleetFilters } from './FleetFilters';
import { activeFilterCount, applyFilters, priceBounds, sortCars, type FleetFilters as Filters } from './filters';
import { useAvailableCars } from './useAvailableCars';

export function FleetPage() {
  const { t } = useTranslation('fleet');
  const lang = useLang();
  const market = LOCALES[lang];
  useDocumentTitle(t('meta.title'));

  const [params, setParams] = useSearchParams();
  const search = parseSearch(params);
  const period = searchPeriod(search, market.timezone);
  const [editing, setEditing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();

  const branches = useBranches(market.country);
  const cars = useAvailableCars({ country: market.country, from: period?.from, to: period?.to });
  const branch = branches.data?.find((b) => b.slug === search.branch);

  const inBranch = (cars.data ?? []).filter((c) => !search.branch || c.branch.slug === search.branch);
  const filters: Filters = {
    category: search.category,
    seats: search.seats,
    transmission: search.transmission,
    maxPrice: search.maxPrice,
  };
  const results = sortCars(applyFilters(inBranch, filters), search.sort);
  const activeCount = activeFilterCount(filters);
  const range = priceBounds(inBranch);

  const update = (patch: Partial<typeof search>) =>
    setParams(toSearchParams({ ...search, ...patch }), { replace: true, preventScrollReset: true });
  const resetFilters = () =>
    update({ category: undefined, seats: undefined, transmission: undefined, maxPrice: undefined });

  // Carry the search to the car page so it knows the dates.
  const carQuery = toSearchParams({ mode: search.mode, branch: search.branch, from: search.from, to: search.to }).toString();

  const where =
    search.mode === 'delivery' && branch
      ? t('summary.delivery', { branch: branch.name })
      : (branch?.name ?? t('summary.allBranches'));

  return (
    <div className="page-container py-10 lg:py-16">
      <header className="flex flex-col gap-6">
        <h1 className="text-heading-l text-fg lg:text-display-l">{t('title')}</h1>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-divider bg-surface px-5 py-3 sm:rounded-pill">
            <span className="flex items-center gap-2 text-body-s-medium text-fg">
              <MapPin aria-hidden className="size-4 text-accent" strokeWidth={1.75} />
              {where}
            </span>
            <span className="flex items-center gap-2 text-body-s text-fg-secondary">
              <CalendarDays aria-hidden className="size-4 text-accent" strokeWidth={1.75} />
              {period ? (
                <span className="text-fg">
                  {formatDateTime(period.from, lang, market.timezone)} – {formatDateTime(period.to, lang, market.timezone)}
                </span>
              ) : (
                t('summary.chooseDates')
              )}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              aria-expanded={editing}
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? t('summary.close') : t('summary.edit')}
            </Button>
          </div>
          {editing && <SearchPanel variant="compact" initial={search} onSearched={() => setEditing(false)} />}
        </div>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[300px_1fr]">
        {/* Filters: sidebar on desktop, a disclosure on smaller screens */}
        <aside aria-label={t('filters.title')} className="lg:sticky lg:top-6 lg:self-start">
          <div className="lg:hidden">
            <Chip selected={filtersOpen} aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen((v) => !v)}>
              <SlidersHorizontal aria-hidden className="size-4" strokeWidth={1.75} />
              {t('filters.toggle')}
              {activeCount > 0 && <span className="text-caption">({t('filters.activeCount', { count: activeCount })})</span>}
            </Chip>
          </div>
          <div
            id={filtersId}
            className={`${filtersOpen ? 'mt-4 block' : 'hidden'} rounded-card border border-divider bg-surface p-6 lg:mt-0 lg:block`}
          >
            <FleetFilters
              filters={filters}
              onChange={(next) => update(next)}
              onReset={resetFilters}
              currency={market.currency}
              priceRange={range}
            />
            <Button variant="primary" fullWidth className="mt-8 lg:hidden" onClick={() => setFiltersOpen(false)}>
              {t('filters.showResults', { count: results.length })}
            </Button>
          </div>
        </aside>

        <section aria-labelledby="fleet-results" aria-busy={cars.status === 'loading'}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 id="fleet-results" className="text-title text-fg" aria-live="polite">
              {cars.status === 'success' &&
                (period
                  ? t('summary.available', { count: results.length })
                  : t('summary.all', { count: results.length }))}
            </h2>
            <Select
              label={t('sort.label')}
              value={search.sort}
              onChange={(e) => update({ sort: e.target.value as SortKey })}
              className="w-full sm:w-56"
            >
              {SORT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(`sort.${key}`)}
                </option>
              ))}
            </Select>
          </div>

          {cars.status === 'error' && (
            <div role="alert" className="flex flex-col items-start gap-4 rounded-card border border-status-danger bg-status-danger-soft p-6">
              <p className="text-body-m text-fg">{t('state.error', { ns: 'common' })}</p>
              <Button variant="secondary" size="sm" onClick={cars.reload}>
                {t('actions.retry', { ns: 'common' })}
              </Button>
            </div>
          )}

          {cars.status === 'loading' && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <li key={i} className="h-[27rem] animate-pulse rounded-card bg-subtle" />
              ))}
            </ul>
          )}

          {cars.status === 'success' && results.length === 0 && (
            <div className="flex flex-col items-start gap-4 rounded-card border border-divider bg-surface p-8">
              <h3 className="text-heading-m text-fg">{t('empty.title')}</h3>
              <p className="text-body-m text-fg-secondary">
                {activeCount > 0 || search.branch ? t('empty.bodyFiltered') : t('empty.bodyDates')}
              </p>
              {activeCount > 0 && (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  <X aria-hidden className="size-4" strokeWidth={1.75} />
                  {t('empty.reset')}
                </Button>
              )}
            </div>
          )}

          {cars.status === 'success' && results.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((car) => (
                <li key={car.id} className="flex">
                  <CarCard car={car} to={`/${lang}/fleet/${car.slug}${carQuery ? `?${carQuery}` : ''}`} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
