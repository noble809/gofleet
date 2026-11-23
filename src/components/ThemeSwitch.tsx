import { Monitor, Moon, Sun } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { setThemeChoice, useThemeChoice, type ThemeChoice } from '@/lib/theme';

const OPTIONS: Array<{ value: ThemeChoice; Icon: typeof Sun }> = [
  { value: 'light', Icon: Sun },
  { value: 'dark', Icon: Moon },
  { value: 'system', Icon: Monitor },
];

/** Light / Dark / System. Sits on dark surfaces (footer, account menu). */
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const choice = useThemeChoice();
  const name = useId();

  return (
    <fieldset className={`inline-flex items-center gap-1 rounded-pill border border-divider-inverse p-1 ${className}`}>
      <legend className="sr-only">{t('theme.label')}</legend>
      {OPTIONS.map(({ value, Icon }) => (
        <label
          key={value}
          className={`relative inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-pill px-3 text-body-s-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
            choice === value ? 'bg-inverse-raised text-fg-inverse' : 'text-fg-inverse-secondary hover:text-fg-inverse'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={value}
            checked={choice === value}
            onChange={() => setThemeChoice(value)}
            className="sr-only"
          />
          <Icon aria-hidden className="size-4" strokeWidth={1.75} />
          {t(`theme.${value}`)}
        </label>
      ))}
    </fieldset>
  );
}
