import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { demoBranches } from '@/lib/demo-data';
import { useLang } from '@/i18n/useLang';
import { LanguageSwitch } from './LanguageSwitch';
import { Logo } from './Logo';
import { ThemeSwitch } from './ThemeSwitch';

// Branch names only change with the fleet; reading them from the demo fleet keeps the
// footer static (no request on every page). TODO: read from the branches table once
// admins can add branches.
const branchesByCountry = {
  GB: demoBranches.filter((b) => b.country === 'GB').map((b) => b.name),
  FR: demoBranches.filter((b) => b.country === 'FR').map((b) => b.name),
};

export function Footer() {
  const { t } = useTranslation();
  const lang = useLang();

  return (
    <footer className="bg-inverse text-fg-inverse">
      <div className="page-container grid gap-12 py-16 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:py-24">
        <div className="flex flex-col gap-4">
          <Logo theme="dark" />
          <p className="max-w-xs text-body-s text-fg-inverse-secondary">{t('brand.tagline')}</p>
        </div>

        <nav aria-labelledby="footer-rent">
          <h2 id="footer-rent" className="mb-4 text-overline text-fg-inverse-accent">
            {t('footer.rent')}
          </h2>
          <ul className="flex flex-col gap-3 text-body-s">
            <li>
              <Link to={`/${lang}/fleet`} className="rounded-sm text-fg-inverse-secondary hover:text-fg-inverse">
                {t('nav.fleet')}
              </Link>
            </li>
            <li>
              <Link to={`/${lang}#locations`} className="rounded-sm text-fg-inverse-secondary hover:text-fg-inverse">
                {t('nav.locations')}
              </Link>
            </li>
            <li>
              <Link to={`/${lang}#delivery`} className="rounded-sm text-fg-inverse-secondary hover:text-fg-inverse">
                {t('nav.delivery')}
              </Link>
            </li>
          </ul>
        </nav>

        {(['GB', 'FR'] as const).map((country) => (
          <section key={country} aria-labelledby={`footer-${country}`}>
            <h2 id={`footer-${country}`} className="mb-4 text-overline text-fg-inverse-accent">
              {t(country === 'GB' ? 'footer.england' : 'footer.france')}
            </h2>
            <ul className="flex flex-col gap-3 text-body-s text-fg-inverse-secondary">
              {branchesByCountry[country].map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="border-t border-divider-inverse">
        <div className="page-container flex flex-col gap-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 text-caption text-fg-inverse-secondary">
            <p>{t('footer.legal', { year: new Date().getFullYear() })}</p>
            <p className="flex items-center gap-1.5">
              <Lock aria-hidden className="size-3.5" strokeWidth={1.75} />
              {t('footer.stripe')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LanguageSwitch theme="dark" />
            <ThemeSwitch />
          </div>
        </div>
      </div>
    </footer>
  );
}
