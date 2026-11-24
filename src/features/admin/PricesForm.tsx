import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { adminApi } from '@/lib/api/admin';
import type { CategoryPrices } from '@/types/admin';
import type { CarCategory, Currency } from '@/types/domain';
import { CATEGORIES } from '../search/searchParams';
import { parseMajor, toMajor } from './money';

const CURRENCIES: Currency[] = ['GBP', 'EUR'];

/** Daily price per category, in pounds for England and euros for France (no conversion). */
export function PricesForm({ initial, disabled }: { initial: CategoryPrices; disabled: boolean }) {
  const { t } = useTranslation('admin');
  const [values, setValues] = useState(() =>
    Object.fromEntries(CURRENCIES.flatMap((c) => CATEGORIES.map((cat) => [`${c}.${cat}`, toMajor(initial[c][cat])]))),
  );
  const [state, setState] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next = { GBP: {}, EUR: {} } as CategoryPrices;
    for (const c of CURRENCIES) {
      for (const cat of CATEGORIES) {
        const minor = parseMajor(values[`${c}.${cat}`] ?? '');
        if (minor === null || Number.isNaN(minor) || minor <= 0) {
          setState({ tone: 'danger', text: t('settings.invalid') });
          return;
        }
        next[c][cat as CarCategory] = minor;
      }
    }
    try {
      await adminApi.saveCategoryPrices(next);
      setState({ tone: 'success', text: t('settings.saved') });
    } catch {
      setState({ tone: 'danger', text: t('errors.generic') });
    }
  }

  return (
    <form onSubmit={onSubmit} aria-labelledby="prices-title" className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-6">
      <div>
        <h2 id="prices-title" className="text-heading-s text-fg">
          {t('settings.prices')}
        </h2>
        <p className="text-body-s text-fg-secondary">{t('settings.pricesIntro')}</p>
      </div>
      <div className="grid gap-6 @3xl:grid-cols-2">
        {CURRENCIES.map((currency) => (
          <fieldset key={currency} className="flex flex-col gap-3" disabled={disabled}>
            <legend className="mb-2 text-overline text-fg-secondary">
              {currency === 'GBP' ? t('settings.england') : t('settings.france')}
            </legend>
            {CATEGORIES.map((cat) => (
              <Input
                key={cat}
                label={t(`category.${cat}`, { ns: 'common' })}
                inputMode="decimal"
                value={values[`${currency}.${cat}`] ?? ''}
                onChange={(e) => setValues({ ...values, [`${currency}.${cat}`]: e.target.value })}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <div aria-live="polite">{state && <InlineStatus tone={state.tone} text={state.text} />}</div>
      <Button type="submit" variant="gold" className="self-start" disabled={disabled}>
        {t('settings.save')}
      </Button>
    </form>
  );
}
