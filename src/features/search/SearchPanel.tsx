import { Building2, Car, MapPin, Truck } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/components/Button';
import { Select } from '@/components/Select';
import { joinWallTime, todayIn, wallClock, wallDate, wallTimeToUtc } from '@/lib/dates';
import { LOCALES } from '@/lib/locale';
import { useLang } from '@/i18n/useLang';
import type { PickupType } from '@/types/domain';
import { DateTimeField } from './DateTimeField';
import { CATEGORIES, defaultDates, timeSlots, toSearchParams, type SearchState } from './searchParams';
import { useBranches } from './useBranches';

interface SearchPanelProps {
  /** hero = floating panel on the home page; compact = inline on the fleet page */
  variant?: 'hero' | 'compact';
  initial?: Partial<SearchState>;
  onSearched?: () => void;
}

type Errors = Partial<Record<'branch' | 'from' | 'to', string>>;

/**
 * Hero search panel: "Collect at a branch / Deliver to my address", then branch,
 * pick-up, return and category, then the Gold "Search cars" button.
 * Results go to /:lang/fleet with the search in the URL.
 *
 * TODO(design): swap the native date inputs for the Calendar range picker
 * (DESIGN.md §6) once it's built for the booking "Dates & place" step.
 */
export function SearchPanel({ variant = 'hero', initial, onSearched }: SearchPanelProps) {
  const { t } = useTranslation('home');
  const lang = useLang();
  const navigate = useNavigate();
  const market = LOCALES[lang];
  const branches = useBranches(market.country);
  const formId = useId();

  const defaults = defaultDates(market.timezone);
  const [mode, setMode] = useState<PickupType>(initial?.mode ?? 'branch');
  const [branch, setBranch] = useState(initial?.branch ?? '');
  const [fromDate, setFromDate] = useState(wallDate(initial?.from ?? defaults.from));
  const [fromTime, setFromTime] = useState(wallClock(initial?.from ?? defaults.from));
  const [toDate, setToDate] = useState(wallDate(initial?.to ?? defaults.to));
  const [toTime, setToTime] = useState(wallClock(initial?.to ?? defaults.to));
  const [category, setCategory] = useState(initial?.category ?? '');
  const [errors, setErrors] = useState<Errors>({});

  const today = todayIn(market.timezone);
  const slots = timeSlots();
  const radiusKm = branches.data?.[0]?.deliveryRadiusKm ?? 25;

  function validate(): Errors {
    const next: Errors = {};
    if (mode === 'delivery' && !branch) next.branch = t('search.errors.branchRequired');
    const from = joinWallTime(fromDate, fromTime);
    const to = joinWallTime(toDate, toTime);
    try {
      if (wallTimeToUtc(from, market.timezone).getTime() <= Date.now()) next.from = t('search.errors.past');
      if (to <= from) next.to = t('search.errors.order');
    } catch {
      next.from = t('search.errors.past');
    }
    return next;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const params = toSearchParams({
      ...initial,
      mode,
      branch: branch || undefined,
      from: joinWallTime(fromDate, fromTime),
      to: joinWallTime(toDate, toTime),
      category: category ? (category as SearchState['category']) : undefined,
    });
    onSearched?.();
    navigate(`/${lang}/fleet?${params.toString()}`);
  }

  const hero = variant === 'hero';
  const modes: Array<{ value: PickupType; label: string; Icon: typeof Building2 }> = [
    { value: 'branch', label: t('search.collect'), Icon: Building2 },
    { value: 'delivery', label: t('search.deliver'), Icon: Truck },
  ];

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={t('search.label')}
      className={`flex flex-col gap-5 rounded-card border border-divider bg-surface p-5 sm:p-6 ${hero ? 'shadow-floating' : ''}`}
    >
      <fieldset>
        <legend className="sr-only">{t('search.mode')}</legend>
        <div className="inline-flex w-full flex-wrap gap-1 rounded-control bg-subtle p-1 sm:w-auto">
          {modes.map(({ value, label, Icon }) => (
            <label
              key={value}
              className={`relative flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-control px-4 text-body-s-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus sm:flex-none ${
                mode === value ? 'bg-surface text-fg shadow-card' : 'text-fg-secondary hover:text-fg'
              }`}
            >
              <input
                type="radio"
                name={`${formId}-mode`}
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-4 text-accent" strokeWidth={1.75} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div
        className={`grid gap-4 ${hero ? 'lg:grid-cols-[1.15fr_1.35fr_1.35fr_1.15fr_auto] lg:items-start lg:gap-0 lg:divide-x lg:divide-divider' : 'lg:grid-cols-[1.15fr_1.35fr_1.35fr_1.15fr_auto] lg:items-start lg:gap-4'}`}
      >
        <Select
          label={mode === 'delivery' ? t('search.deliverFrom') : t('search.branch')}
          icon={mode === 'delivery' ? <MapPin /> : <Building2 />}
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          error={errors.branch}
          hint={mode === 'delivery' ? t('search.deliveryHelp', { km: radiusKm }) : undefined}
          className={hero ? 'lg:pr-4' : ''}
        >
          <option value="">{mode === 'delivery' ? '—' : t('search.allBranches')}</option>
          {branches.data?.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </Select>

        <DateTimeField
          legend={t('search.pickup')}
          dateLabel={t('search.pickupDate')}
          timeLabel={t('search.pickupTime')}
          date={fromDate}
          time={fromTime}
          min={today}
          slots={slots}
          onDate={setFromDate}
          onTime={setFromTime}
          error={errors.from}
          className={hero ? 'lg:px-4' : ''}
        />

        <DateTimeField
          legend={t('search.return')}
          dateLabel={t('search.returnDate')}
          timeLabel={t('search.returnTime')}
          date={toDate}
          time={toTime}
          min={fromDate || today}
          slots={slots}
          onDate={setToDate}
          onTime={setToTime}
          error={errors.to}
          className={hero ? 'lg:px-4' : ''}
        />

        <Select
          label={t('search.category')}
          icon={<Car />}
          value={category}
          onChange={(e) => setCategory(e.target.value as typeof category)}
          className={hero ? 'lg:px-4' : ''}
        >
          <option value="">{t('search.anyCategory')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`category.${c}`, { ns: 'common' })}
            </option>
          ))}
        </Select>

        <div className={`flex flex-col ${hero ? 'lg:pl-4' : ''}`}>
          <span aria-hidden className="hidden text-caption lg:block lg:invisible">
            &nbsp;
          </span>
          <Button type="submit" variant="gold" className="lg:mt-1.5" fullWidth>
            {t('search.submit')}
          </Button>
        </div>
      </div>
    </form>
  );
}
