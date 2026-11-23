import { Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { findBooking, type BookingView } from '@/lib/api/bookings';

interface BookingLookupProps {
  reference: string;
  onFound: (booking: BookingView) => void;
}

/** Guests on another device: reference + the email used to book. TODO(open-question #9). */
export function BookingLookup({ reference, onFound }: BookingLookupProps) {
  const { t } = useTranslation('booking');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'notFound' | 'error'>('idle');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setState('busy');
    try {
      const booking = await findBooking(reference, email.trim());
      if (booking) onFound(booking);
      else setState('notFound');
    } catch {
      setState('error');
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-lg flex-col gap-5">
      <h1 className="text-heading-l text-fg">{t('lookup.title')}</h1>
      <p className="text-body-m text-fg-secondary">{t('lookup.body', { reference })}</p>
      <Input
        type="email"
        label={t('driver.email')}
        icon={<Mail />}
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {state === 'notFound' && <InlineStatus tone="danger" text={t('lookup.notFound')} />}
      {state === 'error' && <InlineStatus tone="danger" text={t('state.error', { ns: 'common' })} />}
      <Button type="submit" variant="primary" disabled={state === 'busy' || !email.trim()} className="self-start">
        {t('lookup.submit')}
      </Button>
    </form>
  );
}
