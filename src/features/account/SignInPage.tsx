import { Lock, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { accountErrorCode, signIn, type AccountErrorCode } from '@/lib/api/account';
import { isDemoMode } from '@/lib/supabase';
import { useLang } from '@/i18n/useLang';
import { AuthLayout } from './AuthLayout';
import { safeNext, validateSignIn, type AccountFieldErrors } from './validation';

export function SignInPage() {
  const { t } = useTranslation('account');
  const lang = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'), `/${lang}/account/bookings`);
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<AccountFieldErrors>({});
  const [failure, setFailure] = useState<AccountErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const withNext = (path: string) => `${path}?next=${encodeURIComponent(next)}`;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateSignIn({ email, password });
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate(next, { replace: true });
    } catch (error) {
      setFailure(accountErrorCode(error));
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('signIn.title')} intro={t('signIn.intro')} metaTitle={t('signIn.meta')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Input
          type="email"
          label={t('fields.email')}
          icon={<Mail />}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email && t(errors.email as 'errors.email')}
        />
        <Input
          type="password"
          label={t('fields.password')}
          icon={<Lock />}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password && t(errors.password as 'errors.required')}
        />
        <Link to={`/${lang}/account/reset`} className="-mt-2 self-start rounded-sm text-body-s-medium text-fg-accent hover:underline">
          {t('signIn.forgot')}
        </Link>
        {failure && (
          <div role="alert">
            <InlineStatus tone="danger" text={t(`errors.${failure}`)} />
          </div>
        )}
        <Button type="submit" variant="gold" fullWidth disabled={busy || isDemoMode}>
          {t('signIn.submit')}
        </Button>
        <p className="text-body-s text-fg-secondary">
          {t('signIn.noAccount')}{' '}
          <Link to={withNext(`/${lang}/account/signup`)} className="rounded-sm text-body-s-medium text-fg underline">
            {t('signIn.createAccount')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
