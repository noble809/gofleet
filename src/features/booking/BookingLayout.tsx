import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { ButtonLink } from '@/components/ButtonLink';
import { useLang } from '@/i18n/useLang';
import { useCarListing } from '../car/useCarListing';
import { BookingShell } from './BookingShell';

/** /:lang/book/:slug/* — loads the car, then hands over to the booking shell. */
export function BookingLayout() {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const { slug = '' } = useParams();
  const listing = useCarListing(slug);

  if (listing.status === 'loading') {
    return <div className="page-container h-[60vh] animate-pulse py-16" aria-busy="true" />;
  }
  if (listing.status === 'error' || !listing.data) {
    return (
      <section className="page-container flex flex-col items-start gap-4 py-24">
        <h1 className="text-heading-l text-fg">
          {listing.status === 'error' ? t('state.error', { ns: 'common' }) : t('notFound.title', { ns: 'car' })}
        </h1>
        <ButtonLink to={`/${lang}/fleet`} variant="primary">
          {t('notFound.cta', { ns: 'car' })}
        </ButtonLink>
      </section>
    );
  }
  return <BookingShell key={listing.data.id} car={listing.data} />;
}
