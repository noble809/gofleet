import { Lock, Mail, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { accountErrorCode, signUp, type AccountErrorCode } from '@/lib/api/account';
import { isDemoMode } from '@/lib/supabase';
import { useLang } from '@/i18n/useLang';
import { AuthLayout } from './AuthLayout';
import { safeNext, validateSignUp, type AccountFieldErrors } from './validation';

/** Screen 10 — Account sign up. */
export function SignUpPage() {
  const { t } = useTranslation('account');
  const lang = useLang();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'), `/${lang}/account/bookings`);
  const [form, setForm] = useState({ name: '', email: params.get('email') ?? '', password: '' });
  const [errors, setErrors] = useState<AccountFieldErrors>({});
  const [failure, setFailure] = useState<AccountErrorCode | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateSignUp(form);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp({ ...form, email: form.email.trim(), lang });
      if (needsConfirmation) {
        setSentTo(form.email.trim());
        setBusy(false);
      } else {
        navigate(next, { replace: true });
      }
    } catch (error) {
      setFailure(accountErrorCode(error));
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={t('signUp.title')} intro={t('signUp.intro')} metaTitle={t('signUp.meta')}>
      {sentTo ? (
        <div role="status">
          <InlineStatus tone="success" text={t('signUp.checkEmail', { email: sentTo })} />
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Input
            label={t('fields.name')}
            icon={<User />}
            autoComplete="name"
            value={form.name}
            onChange={field('name')}
            error={errors.name && t(errors.name as 'errors.required')}
          />
          <Input
            type="email"
            label={t('fields.email')}
            icon={<Mail />}
            autoComplete="email"
            value={form.email}
            onChange={field('email')}
            error={errors.email && t(errors.email as 'errors.email')}
          />
          <Input
            type="password"
            label={t('fields.password')}
            hint={t('fields.passwordHint')}
            icon={<Lock />}
            autoComplete="new-password"
            value={form.password}
            onChange={field('password')}
            error={errors.password && t(errors.password as 'errors.passwordLength')}
          />
          {failure && (
            <div role="alert">
              <InlineStatus tone="danger" text={t(`errors.${failure}`)} />
            </div>
          )}
          <Button type="submit" variant="gold" fullWidth disabled={busy || isDemoMode}>
            {t('signUp.submit')}
          </Button>
          <p className="text-body-s text-fg-secondary">
            {t('signUp.haveAccount')}{' '}
            <Link
              to={`/${lang}/account/signin?next=${encodeURIComponent(next)}`}
              className="rounded-sm text-body-s-medium text-fg underline"
            >
              {t('signUp.signIn')}
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
