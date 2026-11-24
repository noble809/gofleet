import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { adminApi } from '@/lib/api/admin';
import type { Branch } from '@/types/domain';
import { parseMajor, toMajor } from './money';

/** Flat delivery fee for one branch, in the branch's currency. */
export function DeliveryFeeRow({ branch, disabled }: { branch: Branch; disabled: boolean }) {
  const { t } = useTranslation('admin');
  const [value, setValue] = useState(toMajor(branch.deliveryFee));
  const [state, setState] = useState<'idle' | 'saved' | 'invalid' | 'error'>('idle');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const minor = parseMajor(value);
    if (minor === null || Number.isNaN(minor) || minor <= 0) {
      setState('invalid');
      return;
    }
    try {
      await adminApi.saveDeliveryFee(branch.id, minor);
      setState('saved');
    } catch {
      setState('error');
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <Input
        label={`${branch.name} (${branch.currency})`}
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setState('idle');
        }}
        error={state === 'invalid' ? t('settings.invalid') : state === 'error' ? t('errors.generic') : undefined}
        className="w-64"
        disabled={disabled}
      />
      <Button type="submit" variant="secondary" size="sm" className="min-h-12" disabled={disabled} aria-label={t('settings.saveFee', { branch: branch.name })}>
        {state === 'saved' ? t('settings.feeSaved') : t('settings.saveShort')}
      </Button>
      {/* The button's accessible name is "Save fee for …", so announce the result separately. */}
      <span aria-live="polite" className="sr-only">
        {state === 'saved' ? t('settings.feeSaved') : ''}
      </span>
    </form>
  );
}
