import { Baby, Gauge, MapPinned, ShieldCheck, UserPlus } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { OptionCard } from '@/components/OptionCard';
import { QuantityStepper } from '@/components/QuantityStepper';
import { localized } from '@/lib/car';
import { formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import { useBooking, useStepRedirect } from './BookingContext';
import { StepActions } from './StepActions';

const ICONS: Record<string, ReactNode> = {
  child_seat: <Baby />,
  additional_driver: <UserPlus />,
  sat_nav: <MapPinned />,
  unlimited_mileage: <Gauge />,
};

/** Step 2 — Extras: one protection level, then add-ons with quantities. */
export function ExtrasStep() {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const navigate = useNavigate();
  const redirect = useStepRedirect('extras');
  const { car, extras, draft, dispatch, stepPath } = useBooking();
  if (redirect) return <Navigate to={redirect} replace />;

  const price = (amount: number) => formatPrice(amount, car.currency, lang);
  const perDay = (amount: number, pricing: string) =>
    pricing === 'per_day' ? t('extras.perDay', { price: price(amount) }) : t('extras.perBooking', { price: price(amount) });
  const protections = extras.filter((e) => e.kind === 'protection');
  const addons = extras.filter((e) => e.kind === 'addon');

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    navigate(stepPath('driver'));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-10">
      <h1 className="text-heading-l text-fg">{t('steps.extras')}</h1>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-heading-s text-fg">{t('extras.protectionTitle')}</legend>
        <p className="mb-3 text-body-s text-fg-secondary">{t('extras.protectionIntro')}</p>
        {protections.map((p) => (
          <OptionCard
            key={p.id}
            name="protection"
            value={p.code}
            checked={draft.protection === p.code}
            onChange={() => dispatch({ type: 'protection', code: p.code })}
            icon={<ShieldCheck />}
            title={localized(lang, p.nameEn, p.nameFr)}
            badge={p.isRecommended ? t('extras.recommended') : undefined}
            description={
              <>
                {localized(lang, p.descriptionEn, p.descriptionFr)}
                <br />
                <span className="text-fg">
                  {p.excess ? t('extras.excess', { amount: price(p.excess) }) : t('extras.noExcess')}
                </span>
              </>
            }
            aside={p.price === 0 ? t('summary.included') : `+${perDay(p.price, p.pricing)}`}
          />
        ))}
      </fieldset>

      <section aria-labelledby="addons-title" className="flex flex-col gap-3">
        <h2 id="addons-title" className="text-heading-s text-fg">
          {t('extras.addonsTitle')}
        </h2>
        <ul className="flex flex-col divide-y divide-divider rounded-card border border-divider bg-surface">
          {addons.map((a) => {
            const name = localized(lang, a.nameEn, a.nameFr);
            const quantity = draft.extras[a.code] ?? 0;
            return (
              <li key={a.id} className="grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-3 p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-subtle text-accent [&>svg]:size-5">
                  {ICONS[a.code]}
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-title text-fg">{name}</p>
                  <p className="text-body-s text-fg-secondary">{localized(lang, a.descriptionEn, a.descriptionFr)}</p>
                  <p className="text-body-s-medium text-fg">{perDay(a.price, a.pricing)}</p>
                </div>
                <div className="col-start-2 sm:col-start-auto">
                  <QuantityStepper
                    value={quantity}
                    max={a.maxQuantity}
                    onChange={(q) => dispatch({ type: 'extra', code: a.code, quantity: q })}
                    decreaseLabel={t('extras.remove', { name })}
                    increaseLabel={t('extras.add', { name })}
                    valueLabel={t('extras.quantity', { name, count: quantity })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {(draft.extras.additional_driver ?? 0) > 0 && (
          <p className="text-caption text-fg-secondary">{t('extras.driverNote')}</p>
        )}
      </section>

      <StepActions back={stepPath('dates')} label={t('continue')} />
    </form>
  );
}
