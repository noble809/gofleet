import { ArrowLeft, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { formatPrice } from '@/lib/format';
import { useLang } from '@/i18n/useLang';
import { useBooking } from './BookingContext';

interface StepActionsProps {
  back?: string;
  label: ReactNode;
  disabled?: boolean;
  busy?: boolean;
  /** Submit the step's <form> (default) or run a handler. */
  onClick?: () => void;
}

/**
 * The step's main action. Desktop: Back + Gold button under the form.
 * Mobile: a white bar fixed to the bottom with the running total and the button.
 */
export function StepActions({ back, label, disabled, busy, onClick }: StepActionsProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const { quote, car } = useBooking();

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-divider bg-surface px-5 py-3 lg:static lg:mt-10 lg:border-0 lg:bg-transparent lg:p-0">
      <div className="mx-auto flex max-w-content items-center justify-between gap-4">
        <div className="lg:hidden">
          <p className="text-caption text-fg-secondary">{t('summary.total')}</p>
          <p className="text-title text-fg">{quote ? formatPrice(quote.total, car.currency, lang, { exact: true }) : '—'}</p>
        </div>
        {back && (
          <Link to={back} className="hidden min-h-11 items-center gap-2 rounded-sm text-body-s-medium text-fg-secondary hover:text-fg lg:inline-flex">
            <ArrowLeft aria-hidden className="size-4" strokeWidth={1.75} />
            {t('back')}
          </Link>
        )}
        <Button
          type={onClick ? 'button' : 'submit'}
          variant="gold"
          onClick={onClick}
          disabled={disabled || busy}
          aria-busy={busy || undefined}
          className="min-w-40 lg:ml-auto"
        >
          {busy && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {label}
        </Button>
      </div>
    </div>
  );
}
