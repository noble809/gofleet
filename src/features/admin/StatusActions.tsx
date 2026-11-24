import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { staffActions } from '@/lib/bookingStatus';
import { formatPrice } from '@/lib/format';
import type { AdminBooking } from '@/types/admin';
import type { BookingStatus } from '@/types/domain';

interface StatusActionsProps {
  booking: AdminBooking;
  busy: boolean;
  onChange: (status: BookingStatus) => void;
}

/** Only the moves allowed from the current status (the database enforces the same rules). */
export function StatusActions({ booking, busy, onChange }: StatusActionsProps) {
  const { t } = useTranslation('admin');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const actions = staffActions(booking.status, booking.pickupType);
  const forward = actions.filter((a) => a !== 'cancelled');

  return (
    <section aria-labelledby="actions-title" className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-6">
      <h2 id="actions-title" className="text-heading-s text-fg">
        {t('detail.actions')}
      </h2>
      {actions.length === 0 && <p className="text-body-s text-fg-secondary">{t('detail.noActions')}</p>}
      {forward.map((status) => (
        <Button key={status} variant="gold" fullWidth disabled={busy} onClick={() => onChange(status)}>
          {t(`action.${status as 'picked_up'}`)}
        </Button>
      ))}
      {actions.includes('cancelled') &&
        (confirmCancel ? (
          <div role="alertdialog" aria-labelledby="cancel-question" className="flex flex-col gap-3 rounded-md bg-status-danger-soft p-4">
            <p id="cancel-question" className="text-body-s-medium text-status-danger">
              {t('detail.cancelConfirm', { reference: booking.reference })}
            </p>
            {booking.paidAt && (
              <p className="text-caption text-fg">
                {t('detail.refundNote', { amount: formatPrice(booking.total, booking.currency, 'en', { exact: true }) })}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setConfirmCancel(false);
                  onChange('cancelled');
                }}
              >
                {t('action.cancelled')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)}>
                {t('detail.keepBooking')}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => setConfirmCancel(true)}>
            {t('action.cancelled')}
          </Button>
        ))}
    </section>
  );
}
