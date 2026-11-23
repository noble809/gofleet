import { Mail, Phone, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { isDemoMode } from '@/lib/supabase';
import { useBooking, useStepRedirect } from './BookingContext';
import { fieldId, validateDriverStep, type FieldErrors } from './draft';
import { DriverFields } from './DriverFields';
import { StepActions } from './StepActions';

/** Step 3 — Driver & licence: contact details, then licence details for every driver. */
export function DriverStep() {
  const { t } = useTranslation('booking');
  const navigate = useNavigate();
  const redirect = useStepRedirect('driver');
  const { draft, dispatch, today, stepPath } = useBooking();
  const [errors, setErrors] = useState<FieldErrors>({});
  if (redirect) return <Navigate to={redirect} replace />;

  const error = (key: string) => (errors[key] ? t(errors[key] as 'errors.required') : undefined);
  const errorCount = Object.keys(errors).length;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateDriverStep(draft, today);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    navigate(stepPath('checkout'));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-heading-l text-fg">{t('steps.driver')}</h1>
        {/* TODO(accounts milestone): "Sign in" and "Create an account" options (DESIGN.md §10.3). */}
        <p className="text-body-m text-fg-secondary">{t('driver.guestIntro')}</p>
        {isDemoMode && <InlineStatus tone="info" text={t('driver.demoUploads')} />}
      </div>

      {errorCount > 0 && (
        <div role="alert">
          <InlineStatus tone="danger" text={t('errors.summary', { count: errorCount })} />
        </div>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 text-heading-s text-fg">{t('driver.contactTitle')}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id={fieldId('contact.name')}
            label={t('driver.contactName')}
            icon={<User />}
            autoComplete="name"
            value={draft.contact.name}
            onChange={(e) => dispatch({ type: 'contact', patch: { name: e.target.value } })}
            onBlur={() => {
              // Most bookers are the main driver: pre-fill, still editable.
              if (!draft.drivers[0]?.fullName && draft.contact.name.trim()) {
                dispatch({ type: 'driver', index: 0, patch: { fullName: draft.contact.name.trim() } });
              }
            }}
            error={error('contact.name')}
          />
          <Input
            id={fieldId('contact.email')}
            type="email"
            label={t('driver.email')}
            hint={t('driver.emailHint')}
            icon={<Mail />}
            autoComplete="email"
            value={draft.contact.email}
            onChange={(e) => dispatch({ type: 'contact', patch: { email: e.target.value } })}
            error={error('contact.email')}
          />
          <Input
            type="tel"
            label={t('driver.phone')}
            icon={<Phone />}
            autoComplete="tel"
            value={draft.contact.phone}
            onChange={(e) => dispatch({ type: 'contact', patch: { phone: e.target.value } })}
          />
        </div>
      </fieldset>

      <section aria-labelledby="licence-title" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id="licence-title" className="text-heading-s text-fg">
            {t('driver.licenceTitle')}
          </h2>
          <p className="text-body-s text-fg-secondary">{t('driver.licenceIntro')}</p>
        </div>
        {draft.drivers.map((driver, index) => (
          <DriverFields
            key={index}
            index={index}
            driver={driver}
            errors={errors}
            today={today}
            minExpiry={draft.to.slice(0, 10)}
            onChange={(patch) => dispatch({ type: 'driver', index, patch })}
          />
        ))}
      </section>

      <StepActions back={stepPath('extras')} label={t('continueToPayment')} />
    </form>
  );
}
