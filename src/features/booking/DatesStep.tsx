import { Building2, Clock, MapPin, Truck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CalendarRangePicker } from '@/components/CalendarRangePicker';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { OptionCard } from '@/components/OptionCard';
import { Select } from '@/components/Select';
import { joinWallTime, wallClock, wallDate } from '@/lib/dates';
import { formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import { useAvailability } from '../car/useAvailability';
import { timeSlots } from '../search/searchParams';
import { useBooking } from './BookingContext';
import { ownHoldCovers, validateDates, type FieldErrors } from './draft';
import { StepActions } from './StepActions';

/** Step 1 — Dates & place: collect or deliver, the date range and times, availability. */
export function DatesStep() {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const navigate = useNavigate();
  const { car, branch, draft, dispatch, period, now, today, stepPath } = useBooking();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [range, setRange] = useState<{ start: string | null; end: string | null }>({
    start: draft.from ? wallDate(draft.from) : null,
    end: draft.to ? wallDate(draft.to) : null,
  });
  const [times, setTimes] = useState({
    from: draft.from ? wallClock(draft.from) : '10:00',
    to: draft.to ? wallClock(draft.to) : '10:00',
  });

  const ownHold = ownHoldCovers(draft, now);
  const checkable = period && period.from.getTime() > now && !ownHold ? period : null;
  const availability = useAvailability(car.id, checkable);
  const available = ownHold || (availability.status === 'success' && availability.data === true);
  const slots = timeSlots(branch.opensAt, branch.closesAt);

  function commit(next: { start: string | null; end: string | null }, nextTimes = times) {
    dispatch({
      type: 'dates',
      from: next.start ? joinWallTime(next.start, nextTimes.from) : '',
      to: next.start && next.end ? joinWallTime(next.end, nextTimes.to) : '',
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateDates(draft, { now: new Date(now), branch });
    setErrors(found);
    if (Object.keys(found).length > 0 || !available) return;
    navigate(stepPath('extras'));
  }

  const status = !period ? (
    <InlineStatus tone="info" text={t('dates.choose')} />
  ) : errors.dates ? null : ownHold ? (
    <InlineStatus tone="success" text={t('dates.heldForYou')} />
  ) : availability.status === 'loading' ? (
    <InlineStatus tone="neutral" text={t('booking.checking', { ns: 'car' })} />
  ) : availability.status === 'error' ? (
    <InlineStatus tone="danger" text={t('state.error', { ns: 'common' })} />
  ) : available ? (
    <InlineStatus tone="success" text={t('booking.available', { ns: 'car' })} />
  ) : (
    <InlineStatus tone="danger" text={t('booking.unavailable', { ns: 'car' })} />
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-10">
      <h1 className="text-heading-l text-fg">{t('steps.dates')}</h1>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-4 text-heading-s text-fg">{t('dates.howTitle')}</legend>
        <OptionCard
          name="mode"
          value="branch"
          checked={draft.mode === 'branch'}
          onChange={() => dispatch({ type: 'mode', mode: 'branch' })}
          icon={<Building2 />}
          title={t('dates.collect', { branch: branch.name })}
          description={
            <>
              {branch.addressLine}, {branch.postcode} {branch.city}
              <br />
              {t('dates.hours', { opens: branch.opensAt, closes: branch.closesAt })}
            </>
          }
          aside={t('summary.included')}
        />
        <OptionCard
          name="mode"
          value="delivery"
          checked={draft.mode === 'delivery'}
          onChange={() => dispatch({ type: 'mode', mode: 'delivery' })}
          icon={<Truck />}
          title={t('dates.deliver')}
          description={t('dates.deliverHelp', { km: branch.deliveryRadiusKm, branch: branch.name })}
          aside={formatPrice(branch.deliveryFee, car.currency, lang)}
        />
      </fieldset>

      {draft.mode === 'delivery' && (
        <fieldset className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <legend className="mb-4 text-heading-s text-fg">{t('dates.addressTitle')}</legend>
          <Input
            id="booking-address-line"
            label={t('dates.addressLine')}
            icon={<MapPin />}
            autoComplete="street-address"
            value={draft.address.line}
            onChange={(e) => dispatch({ type: 'address', patch: { line: e.target.value } })}
            error={errors['address.line'] && t(errors['address.line'] as 'errors.required')}
          />
          <Input
            label={t('dates.postcode')}
            autoComplete="postal-code"
            value={draft.address.postcode}
            onChange={(e) => dispatch({ type: 'address', patch: { postcode: e.target.value } })}
            error={errors['address.postcode'] && t(errors['address.postcode'] as 'errors.required')}
          />
          <Input
            label={t('dates.city')}
            autoComplete="address-level2"
            value={draft.address.city}
            onChange={(e) => dispatch({ type: 'address', patch: { city: e.target.value } })}
            error={errors['address.city'] && t(errors['address.city'] as 'errors.required')}
          />
          {/* TODO(open-question #4): the 25 km radius isn't checked yet (no geocoding); staff confirm it. */}
          <p className="text-caption text-fg-secondary sm:col-span-3">{t('dates.radiusNote', { km: branch.deliveryRadiusKm })}</p>
        </fieldset>
      )}

      <section aria-labelledby="dates-title" className="flex flex-col gap-6">
        <h2 id="dates-title" className="text-heading-s text-fg">
          {t('dates.datesTitle')}
        </h2>
        <div className="rounded-card border border-divider bg-surface p-4 sm:p-6">
          <CalendarRangePicker
            label={t('dates.datesTitle')}
            start={range.start}
            end={range.end}
            min={today}
            onChange={(next) => {
              setRange(next);
              commit(next);
            }}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={t('dates.pickupTime')}
            icon={<Clock />}
            value={times.from}
            error={errors.pickupTime && t('errors.openingHours', { opens: branch.opensAt, closes: branch.closesAt })}
            onChange={(e) => {
              const next = { ...times, from: e.target.value };
              setTimes(next);
              commit(range, next);
            }}
          >
            {slots.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Select
            label={t('dates.returnTime')}
            icon={<Clock />}
            value={times.to}
            error={errors.returnTime && t('errors.openingHours', { opens: branch.opensAt, closes: branch.closesAt })}
            onChange={(e) => {
              const next = { ...times, to: e.target.value };
              setTimes(next);
              commit(range, next);
            }}
          >
            {slots.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          {errors.dates && <InlineStatus tone="danger" text={t(errors.dates as 'errors.chooseDates')} />}
          {status}
        </div>
      </section>

      <StepActions label={t('continue')} disabled={Boolean(period) && !available && availability.status !== 'loading'} />
    </form>
  );
}
