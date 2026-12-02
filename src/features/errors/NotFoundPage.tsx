import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ButtonLink';
import { CarVisual } from '@/components/CarVisual';
import { Logo } from '@/components/Logo';
import { notFoundPhoto } from '@/lib/images';
import { useLang } from '@/i18n/useLang';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

interface NotFoundPageProps {
  /** Rendered outside the locale layout (e.g. /xyz), so bring a minimal header. */
  standalone?: boolean;
}

export function NotFoundPage({ standalone = false }: NotFoundPageProps) {
  const { t } = useTranslation();
  const lang = useLang();
  useDocumentTitle(`${t('notFound.title')} — GoFleet`);

  const body = (
    <section className="page-container flex flex-col items-center gap-8 py-24 text-center">
      <CarVisual body="suv" photo={notFoundPhoto} className="w-full max-w-md" />
      <div className="flex max-w-lg flex-col gap-3">
        <h1 className="text-heading-l text-fg lg:text-display-l">{t('notFound.title')}</h1>
        <p className="text-body-l text-fg-secondary">{t('notFound.body')}</p>
      </div>
      <ButtonLink to={`/${lang}`} variant="primary">
        {t('notFound.cta')}
      </ButtonLink>
    </section>
  );

  if (!standalone) return body;
  return (
    <div className="min-h-dvh bg-page">
      <header className="border-b border-divider">
        <div className="page-container flex h-18 items-center">
          <Logo />
        </div>
      </header>
      <main id="main">{body}</main>
    </div>
  );
}
