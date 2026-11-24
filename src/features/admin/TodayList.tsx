import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { StatusBadge } from '@/components/StatusBadge';
import { carName } from '@/lib/car';
import { formatDateTime } from '@/lib/format';
import type { AdminBooking } from '@/types/admin';
import { LicenceBadge } from './LicenceBadge';

interface TodayListProps {
  title: string;
  bookings: AdminBooking[];
  /** Which time to show: pick-up or return. */
  time: 'pickup' | 'return';
}

/** One of the dashboard's "today" lists: time, car, customer, status. */
export function TodayList({ title, bookings, time }: TodayListProps) {
  const { t } = useTranslation('admin');
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-card border border-divider bg-surface p-5">
      <h2 className="text-heading-s text-fg">
        {title} <span className="text-fg-secondary">({bookings.length})</span>
      </h2>
      {bookings.length === 0 ? (
        <p className="text-body-s text-fg-secondary">{t('dashboard.none')}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-divider">
          {bookings.map((b) => (
            <li key={b.id}>
              <Link
                to={`/admin/bookings/${b.reference}`}
                className="group flex items-center gap-3 rounded-control py-3 hover:bg-subtle sm:px-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-body-s-medium text-fg">
                    {carName(b.car)} · {b.contactName}
                  </p>
                  <p className="text-caption text-fg-secondary">
                    {t('dashboard.at', {
                      time: formatDateTime(time === 'pickup' ? b.pickupAt : b.returnAt, 'en', b.branch.timezone),
                      place: b.pickupType === 'delivery' && b.deliveryAddress ? b.deliveryAddress : b.branch.name,
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge status={b.status} />
                  {time === 'pickup' && <LicenceBadge status={b.licenceStatus} />}
                </div>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-secondary" strokeWidth={1.75} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
