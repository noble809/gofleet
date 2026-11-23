import { Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { accountErrorCode, requestPasswordReset, type AccountErrorCode } from '@/lib/api/account';
import { isDemoMode } from '@/lib/supabase';
import { useLang } from '@/i18n/useLang';
import { AuthLayout } from './AuthLayout';
import { validateEmail } from './validation';

/** Ask for a reset link. The answer never reveals whether the email has an account. */
export function ResetPasswordPage() {
  const { t } = useTranslation('account');
  const lang = useLang();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [failure, setFailure] = useState<AccountErrorCode | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateEmail(email);
    setError(found);
    setFailure(null);
    if (found) return;
    setBusy(true);
    try {
      await requestPasswordReset(email.trim(), lang);
      setSentTo(email.trim());
    } catch (e) {
      setFailure(accountErrorCode(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('reset.title')} intro={t('reset.intro')} metaTitle={t('reset.meta')}>
      {sentTo ? (
        <div role="status">
          <InlineStatus tone="success" text={t('reset.sent', { email: sentTo })} />
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Input
            type="email"
            label={t('fields.email')}
            icon={<Mail />}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error && t(error as 'errors.email')}
          />
          {failure && (
            <div role="alert">
              <InlineStatus tone="danger" text={t(`errors.${failure}`)} />
            </div>
          )}
          <Button type="submit" variant="gold" fullWidth disabled={busy || isDemoMode}>
            {t('reset.submit')}
          </Button>
        </form>
      )}
      <Link to={`/${lang}/account/signin`} className="self-start rounded-sm text-body-s-medium text-fg underline">
        {t('reset.back')}
      </Link>
    </AuthLayout>
  );
}
