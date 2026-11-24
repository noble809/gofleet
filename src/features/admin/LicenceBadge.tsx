import { useTranslation } from 'react-i18next';
import type { LicenceStatus } from '@/types/admin';

const STYLES: Record<LicenceStatus, string> = {
  pending: 'bg-accent-soft text-fg',
  checked: 'bg-status-success-soft text-status-success',
  rejected: 'bg-status-danger-soft text-status-danger',
};

/** Licence check state — a text label, never colour alone. */
export function LicenceBadge({ status }: { status: LicenceStatus }) {
  const { t } = useTranslation('admin');
  return (
    <span className={`inline-flex items-center rounded-pill px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap ${STYLES[status]}`}>
      {t(`licence.${status}`)}
    </span>
  );
}
