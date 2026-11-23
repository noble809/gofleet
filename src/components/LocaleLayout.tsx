import { Info } from 'lucide-react';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useMatch, useParams } from 'react-router';
import i18n from '@/i18n';
import { isDemoMode } from '@/lib/supabase';
import { isLang, LOCALES } from '@/lib/locale';
import { NotFoundPage } from '@/features/errors/NotFoundPage';
import { Footer } from './Footer';
import { NavBar } from './NavBar';

/**
 * Wraps every customer route under /:lang. Sets the i18n language and
 * <html lang> (en-GB / fr-FR) from the URL, then renders nav, page and footer.
 */
export function LocaleLayout() {
  const { lang } = useParams();
  const valid = isLang(lang);
  const isHome = useMatch('/:lang') !== null;
  const { t } = useTranslation();

  useLayoutEffect(() => {
    if (!isLang(lang)) return;
    if (i18n.language !== lang) void i18n.changeLanguage(lang);
    document.documentElement.lang = LOCALES[lang].intl;
  }, [lang]);

  if (!valid) return <NotFoundPage standalone />;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-action px-4 py-3 text-button text-on-action focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('a11y.skipToContent')}
      </a>
      {isDemoMode && (
        <p className="flex items-start justify-center gap-2 bg-accent-soft px-5 py-2.5 text-center text-caption text-fg sm:items-center">
          <Info aria-hidden className="mt-px size-3.5 shrink-0 text-fg-accent sm:mt-0" strokeWidth={2} />
          {t('demo.banner')}
        </p>
      )}
      <div className="relative flex flex-1 flex-col">
        <NavBar theme={isHome ? 'dark' : 'light'} />
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          <Outlet />
        </main>
      </div>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
