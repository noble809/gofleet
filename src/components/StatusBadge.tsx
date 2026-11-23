import { useTranslation } from 'react-i18next';
import type { BookingStatus } from '@/types/domain';

/** Status badge (DESIGN.md §2) — always a text label, never colour alone. */
const STYLES: Record<BookingStatus, string> = {
  pending: 'bg-accent-soft text-fg',
  confirmed: 'bg-status-success-soft text-status-success',
  out_for_delivery: 'bg-status-electric-soft text-status-electric',
  picked_up: 'bg-action text-on-action',
  returned: 'bg-subtle text-fg-secondary',
  cancelled: 'bg-status-danger-soft text-status-danger',
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center rounded-pill px-3 py-1 text-caption font-semibold ${STYLES[status]}`}>
      {t(`status.${status}`)}
    </span>
  );
}
