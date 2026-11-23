import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { signOut, splitBookings } from '@/lib/api/account';
import { useAuth } from '@/lib/auth';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useNow } from '@/lib/useNow';
import { useLang } from '@/i18n/useLang';
import { BookingList } from './BookingList';
import { ProfileForm } from './ProfileForm';
import { useMyBookings, useProfile } from './useAccountData';

/** Screen 10b — Account: my bookings (upcoming and past, with status) and my details. */
export function MyBookingsPage() {
  const { t } = useTranslation('account');
  const lang = useLang();
  const navigate = useNavigate();
  const auth = useAuth();
  const now = useNow();
  const userId = auth.status === 'signedIn' ? auth.user.id : null;
  const bookings = useMyBookings(userId);
  const profile = useProfile(userId);
  useDocumentTitle(t('bookings.meta'));

  if (auth.status === 'loading') return <div className="page-container h-[60vh] animate-pulse py-16" aria-busy="true" />;
  if (auth.status !== 'signedIn') {
    return <Navigate to={`/${lang}/account/signin?next=${encodeURIComponent(`/${lang}/account/bookings`)}`} replace />;
  }

  const email = auth.user.email ?? '';
  const { upcoming, past } = splitBookings(bookings.data ?? [], new Date(now));

  return (
    <div className="page-container flex flex-col gap-10 py-10 lg:py-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-overline text-fg-accent">{t('bookings.overline')}</p>
          <h1 className="text-heading-l text-fg lg:text-display-l">{t('bookings.title')}</h1>
          <p className="text-body-m text-fg-secondary">{t('bookings.signedInAs', { email })}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            await signOut();
            navigate(`/${lang}`);
          }}
        >
          <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
          {t('bookings.signOut')}
        </Button>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-10">
          {bookings.status === 'error' && (
            <div role="alert" className="flex flex-col items-start gap-3">
              <InlineStatus tone="danger" text={t('errors.generic')} />
              <Button variant="secondary" size="sm" onClick={bookings.reload}>
                {t('actions.retry', { ns: 'common' })}
              </Button>
            </div>
          )}
          {bookings.status === 'loading' && <div className="h-48 animate-pulse rounded-card bg-subtle" aria-busy="true" />}
          {bookings.status === 'success' && (
            <>
              <BookingList title={t('bookings.upcoming')} bookings={upcoming} empty={t('bookings.noUpcoming')} cta />
              <BookingList title={t('bookings.past')} bookings={past} empty={t('bookings.noPast')} />
              <p className="text-caption text-fg-secondary">{t('bookings.guestNote', { email })}</p>
            </>
          )}
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          {profile.status === 'success' && (
            <ProfileForm
              userId={auth.user.id}
              initial={profile.data ?? { fullName: '', phone: '', preferredLocale: lang }}
            />
          )}
          {profile.status === 'loading' && <div className="h-80 animate-pulse rounded-card bg-subtle" aria-busy="true" />}
        </div>
      </div>
    </div>
  );
}
