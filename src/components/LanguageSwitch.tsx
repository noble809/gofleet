import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { LOCALES, SUPPORTED_LANGS, switchLocalePath } from '@/lib/locale';
import { useLang } from '@/i18n/useLang';

interface LanguageSwitchProps {
  theme?: 'light' | 'dark';
  className?: string;
}

/**
 * EN · £ / FR · € — switches language AND market (country, branches, currency) together.
 */
export function LanguageSwitch({ theme = 'light', className = '' }: LanguageSwitchProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const { pathname, search } = useLocation();
  const dark = theme === 'dark';

  return (
    <div
      role="group"
      aria-label={t('locale.label')}
      className={`inline-flex items-center gap-1 rounded-pill border p-1 ${dark ? 'border-divider-inverse' : 'border-divider bg-surface'} ${className}`}
    >
      <Globe aria-hidden className={`ml-2 size-4 ${dark ? 'text-fg-inverse-secondary' : 'text-fg-secondary'}`} strokeWidth={1.75} />
      {SUPPORTED_LANGS.map((code) => {
        const active = code === lang;
        return (
          <Link
            key={code}
            to={switchLocalePath(pathname, search, code)}
            hrefLang={LOCALES[code].intl}
            lang={LOCALES[code].intl}
            aria-current={active ? 'true' : undefined}
            aria-label={t(code === 'en' ? 'locale.enLong' : 'locale.frLong')}
            className={`inline-flex min-h-9 items-center rounded-pill px-3 text-body-s-medium whitespace-nowrap transition-colors ${
              active
                ? dark
                  ? 'bg-fg-inverse text-inverse'
                  : 'bg-action text-on-action'
                : dark
                  ? 'text-fg-inverse-secondary hover:text-fg-inverse'
                  : 'text-fg-secondary hover:text-fg'
            }`}
          >
            {t(code === 'en' ? 'locale.en' : 'locale.fr')}
          </Link>
        );
      })}
    </div>
  );
}
