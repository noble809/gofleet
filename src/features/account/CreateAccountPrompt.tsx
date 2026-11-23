import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ButtonLink';
import { useAuth } from '@/lib/auth';
import { isDemoMode } from '@/lib/supabase';
import { useLang } from '@/i18n/useLang';

/**
 * After booking as a guest: suggest an account. Signing up with the booking's email
 * links the booking (claim_guest_bookings once the email is verified).
 */
export function CreateAccountPrompt({ email }: { email: string | null }) {
  const { t } = useTranslation('account');
  const lang = useLang();
  const auth = useAuth();
  if (isDemoMode || auth.status === 'signedIn' || auth.status === 'loading') return null;

  const params = new URLSearchParams({ next: `/${lang}/account/bookings` });
  if (email) params.set('email', email);

  return (
    <section
      aria-labelledby="create-account-title"
      className="flex flex-col items-start gap-4 rounded-card bg-accent-soft p-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-4">
        <UserPlus aria-hidden className="mt-1 size-6 shrink-0 text-fg-accent" strokeWidth={1.75} />
        <div className="flex flex-col gap-1">
          <h2 id="create-account-title" className="text-heading-s text-fg">
            {t('prompt.title')}
          </h2>
          <p className="text-body-s text-fg-secondary">{t('prompt.body')}</p>
        </div>
      </div>
      <ButtonLink to={`/${lang}/account/signup?${params.toString()}`} variant="primary" size="sm" className="shrink-0">
        {t('prompt.cta')}
      </ButtonLink>
    </section>
  );
}
