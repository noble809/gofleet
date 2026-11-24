import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Select } from '@/components/Select';
import { adminApi } from '@/lib/api/admin';
import { carName } from '@/lib/car';
import { addDays, todayIn, wallTimeToUtc } from '@/lib/dates';
import { formatShortDate } from '@/lib/format';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useAdmin } from './AdminContext';
import { MaintenanceForm } from './MaintenanceForm';
import { Timeline } from './Timeline';
import { dayColumns, weekStart } from './timelineLayout';
import { useAdminBookings, useAdminCars, useMaintenance } from './useAdminData';

const DAYS = 14;

/** Availability: the fleet over two weeks, and maintenance blocks (admins add/remove them). */
export function AvailabilityPage() {
  const { t } = useTranslation('admin');
  const { isAdmin } = useAdmin();
  const today = todayIn('Europe/London');
  const [start, setStart] = useState(() => weekStart(today));
  const [market, setMarket] = useState('');
  const [version, setVersion] = useState(0);
  useDocumentTitle(t('meta', { page: t('availability.title') }));

  const columns = useMemo(() => dayColumns(start, DAYS), [start]);
  // Wide enough to cover both time zones' days.
  const range = useMemo(
    () => ({
      from: wallTimeToUtc(`${addDays(start, -1)}T00:00`, 'Europe/London'),
      to: wallTimeToUtc(`${addDays(start, DAYS + 1)}T00:00`, 'Europe/London'),
    }),
    [start],
  );
  const cars = useAdminCars();
  const bookings = useAdminBookings(range, version);
  const blocks = useMaintenance(range, version);

  const visibleCars = (cars.data ?? []).filter((c) => !market || (market === 'GB') === (c.currency === 'GBP'));
  const bookingList = bookings.data ?? bookings.stale ?? [];
  const blockList = blocks.data ?? blocks.stale ?? [];

  async function remove(id: string) {
    await adminApi.deleteMaintenance(id);
    setVersion((v) => v + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-heading-l text-fg">{t('availability.title')}</h1>
          <p className="text-body-s text-fg-secondary">
            {t('availability.range', { from: formatShortDate(columns[0]!, 'en'), to: formatShortDate(columns.at(-1)!, 'en') })}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Select label={t('availability.market')} value={market} onChange={(e) => setMarket(e.target.value)} className="w-56">
            <option value="">{t('bookings.allMarkets')}</option>
            <option value="GB">{t('bookings.england')}</option>
            <option value="FR">{t('bookings.france')}</option>
          </Select>
          <Button variant="secondary" size="sm" className="min-h-12" onClick={() => setStart(addDays(start, -DAYS))} aria-label={t('availability.previous')}>
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <Button variant="secondary" size="sm" className="min-h-12" onClick={() => setStart(weekStart(today))}>
            {t('availability.today')}
          </Button>
          <Button variant="secondary" size="sm" className="min-h-12" onClick={() => setStart(addDays(start, DAYS))} aria-label={t('availability.next')}>
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
      </header>

      {(cars.status === 'error' || bookings.status === 'error') && <InlineStatus tone="danger" text={t('errors.load')} />}
      {cars.status === 'loading' ? (
        <div className="h-96 animate-pulse rounded-card bg-subtle" aria-busy="true" />
      ) : (
        <Timeline cars={visibleCars} bookings={bookingList} blocks={blockList} columns={columns} today={today} />
      )}

      {isAdmin && cars.data ? (
        <MaintenanceForm cars={cars.data} today={today} onAdded={() => setVersion((v) => v + 1)} />
      ) : (
        <p className="text-caption text-fg-secondary">{t('adminOnly')}</p>
      )}

      <section aria-labelledby="blocks-title" className="flex flex-col gap-3">
        <h2 id="blocks-title" className="text-heading-s text-fg">
          {t('availability.blocks')}
        </h2>
        {blockList.length === 0 ? (
          <p className="text-body-s text-fg-secondary">{t('availability.noBlocks')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-divider rounded-card border border-divider bg-surface">
            {blockList.map((m) => {
              const car = cars.data?.find((c) => c.id === m.carId);
              const name = car ? carName(car) : m.carId;
              const tz = car?.currency === 'EUR' ? 'Europe/Paris' : 'Europe/London';
              const lastDay = addDays(todayIn(tz, m.to), -1);
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-body-s">
                  <div>
                    <p className="font-semibold text-fg">
                      {name} · {m.reason || t('availability.legend.maintenance')}
                    </p>
                    <p className="text-fg-secondary">
                      {t('availability.range', { from: formatShortDate(todayIn(tz, m.from), 'en'), to: formatShortDate(lastDay, 'en') })}
                    </p>
                  </div>
                  {isAdmin && (
                    <Button variant="ghost" size="sm" onClick={() => remove(m.id)} aria-label={t('availability.removeLabel', { car: name })}>
                      <Trash2 aria-hidden className="size-4" />
                      {t('availability.remove')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
