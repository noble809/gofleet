import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useReducer } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router';
import { BookingSummary } from '@/components/BookingSummary';
import { Step } from '@/components/Step';
import { carName } from '@/lib/car';
import { todayIn, wallTimeToUtc } from '@/lib/dates';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useNow } from '@/lib/useNow';
import { useLang } from '@/i18n/useLang';
import type { CarListing } from '@/types/domain';
import { useBranches } from '../search/useBranches';
import { parseSearch } from '../search/searchParams';
import { useExtras } from './useExtras';
import { BookingContext, type BookingContextValue } from './BookingContext';
import {
  createDraft,
  datesAreValid,
  deliveryAddressText,
  draftReducer,
  loadDraft,
  quoteDraft,
  saveDraft,
  STEPS,
  type StepKey,
} from './draft';

/**
 * Holds the booking in progress for one car and lays out the four steps:
 * stepper on top, the step on the left, the booking summary on the right
 * (stacked under the form on smaller screens).
 */
export function BookingShell({ car }: { car: CarListing }) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const extras = useExtras(car.currency);
  const branches = useBranches(car.branch.country);
  const now = useNow(15_000);

  const [draft, dispatch] = useReducer(draftReducer, undefined, () => {
    const search = parseSearch(params);
    const saved = loadDraft(car.id);
    const base = saved ?? createDraft(car.id, { licenceCountry: car.branch.country });
    // Dates and mode chosen on the car page win over an older saved draft.
    return {
      ...base,
      mode: params.has('mode') ? search.mode : base.mode,
      from: search.from ?? base.from,
      to: search.to ?? base.to,
    };
  });

  useEffect(() => saveDraft(draft), [draft]);

  const branch = branches.data?.find((b) => b.id === car.branchId);
  const step = (STEPS.find((s) => pathname.endsWith(`/${s}`)) ?? 'dates') as StepKey;
  useDocumentTitle(`${t(`steps.${step}`)} — ${carName(car)} — GoFleet`);

  const value = useMemo<BookingContextValue | null>(() => {
    if (!branch || !extras.data) return null;
    const period = datesAreValid(draft)
      ? { from: wallTimeToUtc(draft.from, branch.timezone), to: wallTimeToUtc(draft.to, branch.timezone) }
      : null;
    const address = deliveryAddressText(draft.address);
    return {
      car,
      branch,
      extras: extras.data,
      draft,
      dispatch,
      quote: quoteDraft(draft, car, extras.data, branch.deliveryFee),
      period,
      place: draft.mode === 'delivery' ? address || t('summary.deliveryPending') : branch.name,
      now,
      today: todayIn(branch.timezone, new Date(now)),
      stepPath: (s: StepKey) => `/${lang}/book/${car.slug}/${s}`,
    };
  }, [branch, car, draft, extras.data, lang, now, t]);

  if (extras.status === 'error' || branches.status === 'error') {
    return <p className="page-container py-24 text-body-l text-fg">{t('state.error', { ns: 'common' })}</p>;
  }
  if (!value) return <div className="page-container h-[60vh] animate-pulse py-16" aria-busy="true" />;

  const current = STEPS.indexOf(step);
  return (
    <BookingContext value={value}>
      <div className="page-container pt-6 pb-32 lg:pt-10 lg:pb-24">
        <Link
          to={`/${lang}/fleet/${car.slug}`}
          className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-sm text-body-s-medium text-fg-secondary hover:text-fg"
        >
          <ArrowLeft aria-hidden className="size-4" strokeWidth={1.75} />
          {t('backToCar', { car: carName(car) })}
        </Link>

        <nav aria-label={t('progress')} className="mb-10">
          {/* Mobile: 4-segment bar */}
          <div className="sm:hidden">
            <p className="mb-2 text-caption text-fg-secondary">
              {t('stepOf', { current: current + 1, total: STEPS.length })} · <span className="text-fg">{t(`steps.${step}`)}</span>
            </p>
            <div className="grid grid-cols-4 gap-1.5" aria-hidden>
              {STEPS.map((s, i) => (
                <span key={s} className={`h-1 rounded-pill ${i <= current ? 'bg-accent' : 'bg-divider'}`} />
              ))}
            </div>
          </div>
          {/* Tablet & desktop: full stepper */}
          <ol className="hidden items-center gap-3 sm:flex">
            {STEPS.map((s, i) => (
              <li key={s} className="flex flex-1 items-center gap-3 last:flex-none">
                <Step
                  state={i < current ? 'done' : i === current ? 'current' : 'upcoming'}
                  number={i + 1}
                  label={t(`steps.${s}`)}
                  to={value.stepPath(s)}
                  stateLabel={i < current ? t('stepDone') : undefined}
                />
                {i < STEPS.length - 1 && (
                  <span aria-hidden className={`h-px flex-1 ${i < current ? 'bg-accent' : 'bg-divider'}`} />
                )}
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="min-w-0">
            <Outlet />
          </div>
          <div className="lg:sticky lg:top-6 lg:self-start">
            <BookingSummary
              car={car}
              place={value.place}
              pickupAt={value.period?.from ?? null}
              returnAt={value.period?.to ?? null}
              quote={value.quote}
              extras={value.extras}
              rentalOnly={step === 'dates'}
            />
          </div>
        </div>
      </div>
    </BookingContext>
  );
}
