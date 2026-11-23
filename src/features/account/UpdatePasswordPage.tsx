import { Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { ButtonLink } from '@/components/ButtonLink';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { accountErrorCode, updatePassword, type AccountErrorCode } from '@/lib/api/account';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/i18n/useLang';
import { AuthLayout } from './AuthLayout';
import { validateNewPassword, type AccountFieldErrors } from './validation';

/**
 * Where the reset email lands. Supabase signs the visitor in from the link
 * (detectSessionInUrl), so a session means the link was valid.
 */
export function UpdatePasswordPage() {
  const { t } = useTranslation('account');
  const lang = useLang();
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<AccountFieldErrors>({});
  const [failure, setFailure] = useState<AccountErrorCode | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateNewPassword(password, confirm);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await updatePassword(password);
      setSaved(true);
    } catch (e) {
      setFailure(accountErrorCode(e));
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (auth.status === 'loading') {
    body = <div className="h-40 animate-pulse rounded-card bg-subtle" aria-busy="true" />;
  } else if (auth.status !== 'signedIn') {
    body = (
      <>
        <InlineStatus tone="danger" text={t('update.noSession')} />
        <Link to={`/${lang}/account/reset`} className="self-start rounded-sm text-body-s-medium text-fg underline">
          {t('update.requestNew')}
        </Link>
      </>
    );
  } else if (saved) {
    body = (
      <>
        <div role="status">
          <InlineStatus tone="success" text={t('update.saved')} />
        </div>
        <ButtonLink to={`/${lang}/account/bookings`} variant="primary" className="self-start">
          {t('nav.myBookings')}
        </ButtonLink>
      </>
    );
  } else {
    body = (
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Input
          type="password"
          label={t('fields.newPassword')}
          hint={t('fields.passwordHint')}
          icon={<Lock />}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password && t(errors.password as 'errors.passwordLength')}
        />
        <Input
          type="password"
          label={t('fields.confirm')}
          icon={<Lock />}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm && t(errors.confirm as 'errors.passwordMatch')}
        />
        {failure && (
          <div role="alert">
            <InlineStatus tone="danger" text={t(`errors.${failure}`)} />
          </div>
        )}
        <Button type="submit" variant="gold" fullWidth disabled={busy}>
          {t('update.submit')}
        </Button>
      </form>
    );
  }

  return (
    <AuthLayout title={t('update.title')} metaTitle={t('update.meta')}>
      {body}
    </AuthLayout>
  );
}
