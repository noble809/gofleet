import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ButtonLink';
import type { MyBooking } from '@/lib/api/account';
import { useLang } from '@/i18n/useLang';
import { MyBookingCard } from './MyBookingCard';

/** A titled list of bookings with an empty state (optionally with a "Find a car" button). */
export function BookingList({ title, bookings, empty, cta = false }: { title: string; bookings: MyBooking[]; empty: string; cta?: boolean }) {
  const { t } = useTranslation('account');
  const lang = useLang();
  return (
    <section className="flex flex-col gap-4" aria-label={title}>
      <h2 className="text-heading-m text-fg">{title}</h2>
      {bookings.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-dashed border-divider p-6">
          <p className="text-body-m text-fg-secondary">{empty}</p>
          {cta && (
            <ButtonLink to={`/${lang}/fleet`} variant="primary" size="sm">
              {t('bookings.browse')}
            </ButtonLink>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {bookings.map((b) => (
            <li key={b.reference}>
              <MyBookingCard booking={b} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
