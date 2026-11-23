import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/Chip';
import { formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import type { Currency } from '@/types/domain';
import { CATEGORIES, SEAT_OPTIONS, TRANSMISSIONS } from '../search/searchParams';
import type { FleetFilters as Filters } from './filters';

interface FleetFiltersProps {
  filters: Filters;
  onChange: (next: Filters) => void;
  onReset: () => void;
  currency: Currency;
  /** Slider bounds in whole currency units; null while loading or with no cars. */
  priceRange: { min: number; max: number } | null;
}

export function FleetFilters({ filters, onChange, onReset, currency, priceRange }: FleetFiltersProps) {
  const { t } = useTranslation('fleet');
  const lang = useLang();
  const priceId = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const maxWhole = filters.maxPrice ? filters.maxPrice / 100 : priceRange?.max;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h2 className="text-heading-s text-fg">{t('filters.title')}</h2>
        <button type="button" onClick={onReset} className="min-h-11 rounded-sm text-body-s-medium text-fg-accent hover:underline">
          {t('filters.reset')}
        </button>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-overline text-fg-secondary">{t('filters.category')}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip selected={!filters.category} onClick={() => set({ category: undefined })}>
            {t('filters.all')}
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c} selected={filters.category === c} onClick={() => set({ category: filters.category === c ? undefined : c })}>
              {t(`category.${c}`, { ns: 'common' })}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-overline text-fg-secondary">{t('filters.seats')}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip selected={!filters.seats} onClick={() => set({ seats: undefined })}>
            {t('filters.seatsAny')}
          </Chip>
          {SEAT_OPTIONS.map((n) => (
            <Chip key={n} selected={filters.seats === n} onClick={() => set({ seats: filters.seats === n ? undefined : n })}>
              {t('filters.seatsMin', { count: n })}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-overline text-fg-secondary">{t('filters.transmission')}</legend>
        <div className="flex flex-wrap gap-2">
          <Chip selected={!filters.transmission} onClick={() => set({ transmission: undefined })}>
            {t('filters.transmissionAny')}
          </Chip>
          {TRANSMISSIONS.map((tr) => (
            <Chip
              key={tr}
              selected={filters.transmission === tr}
              onClick={() => set({ transmission: filters.transmission === tr ? undefined : tr })}
            >
              {t(`transmission.${tr}`, { ns: 'common' })}
            </Chip>
          ))}
        </div>
      </fieldset>

      {priceRange && priceRange.max > priceRange.min && maxWhole !== undefined && (
        <div className="flex flex-col gap-3">
          <label htmlFor={priceId} className="text-overline text-fg-secondary">
            {t('filters.maxPrice')}
          </label>
          <input
            id={priceId}
            type="range"
            min={priceRange.min}
            max={priceRange.max}
            step={10}
            value={Math.min(Math.max(maxWhole, priceRange.min), priceRange.max)}
            aria-valuetext={t('filters.maxPriceValue', { price: formatPrice(maxWhole * 100, currency, lang) })}
            onChange={(e) => {
              const value = Number(e.target.value);
              set({ maxPrice: value >= priceRange.max ? undefined : value * 100 });
            }}
            className="h-11 w-full cursor-pointer accent-accent"
          />
          <p className="flex justify-between text-body-s text-fg-secondary" aria-hidden>
            <span>{formatPrice(priceRange.min * 100, currency, lang)}</span>
            <span className="text-body-s-medium text-fg">
              {t('filters.maxPriceValue', { price: formatPrice(maxWhole * 100, currency, lang) })}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
