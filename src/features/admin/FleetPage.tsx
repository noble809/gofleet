import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { CarVisual } from '@/components/CarVisual';
import { InlineStatus } from '@/components/InlineStatus';
import { carName } from '@/lib/car';
import { formatPrice } from '@/lib/format';
import { carPhotos } from '@/lib/images';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useNow } from '@/lib/useNow';
import type { AdminBooking, AdminCar, MaintenanceBlock } from '@/types/admin';
import { useAdmin } from './AdminContext';
import { CarDrawer } from './CarDrawer';
import { daysAround, useAdminBookings, useAdminBranches, useAdminCars, useCategoryPrices, useMaintenance } from './useAdminData';

type TodayState = 'available' | 'booked' | 'onRent' | 'maintenance';

const STATE_STYLE: Record<TodayState, string> = {
  available: 'bg-status-success-soft text-status-success',
  booked: 'bg-accent-soft text-fg',
  onRent: 'bg-action text-on-action',
  maintenance: 'bg-status-danger-soft text-status-danger',
};

function todayState(car: AdminCar, bookings: AdminBooking[], blocks: MaintenanceBlock[], now: number): TodayState {
  const at = (from: Date, to: Date) => from.getTime() <= now && now < to.getTime();
  if (blocks.some((m) => m.carId === car.id && at(m.from, m.to))) return 'maintenance';
  const current = bookings.filter((b) => b.carId === car.id && at(b.pickupAt, b.returnAt));
  if (current.some((b) => b.status === 'picked_up')) return 'onRent';
  if (current.some((b) => b.status === 'confirmed' || b.status === 'out_for_delivery')) return 'booked';
  return 'available';
}

function TodayBadge({ state }: { state: TodayState }) {
  const { t } = useTranslation('admin');
  return (
    <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap ${STATE_STYLE[state]}`}>
      {t(`fleet.state.${state}`)}
    </span>
  );
}

/** Screen 12 — fleet: every car, what it's doing today, price; admins edit in a drawer. */
export function FleetPage() {
  const { t } = useTranslation('admin');
  const { isAdmin } = useAdmin();
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<AdminCar | 'new' | null>(null);
  const [saved, setSaved] = useState(false);
  const [range] = useState(() => daysAround(Date.now(), 1, 1));
  const cars = useAdminCars(version);
  const bookings = useAdminBookings(range);
  const blocks = useMaintenance(range);
  const branches = useAdminBranches();
  const prices = useCategoryPrices(version);
  useDocumentTitle(t('meta', { page: t('fleet.title') }));

  const list = cars.data ?? cars.stale ?? [];
  const now = useNow();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-heading-l text-fg">{t('fleet.title')}</h1>
          <p className="text-body-s text-fg-secondary">
            {t('fleet.intro', { count: list.length, branches: branches.data?.length ?? 0 })}
          </p>
        </div>
        {isAdmin ? (
          <Button variant="gold" size="sm" onClick={() => setEditing('new')} disabled={!branches.data}>
            <Plus aria-hidden className="size-4" />
            {t('fleet.add')}
          </Button>
        ) : (
          <p className="text-caption text-fg-secondary">{t('adminOnly')}</p>
        )}
      </header>

      <div aria-live="polite">{saved && <InlineStatus tone="success" text={t('car.saved')} />}</div>
      {cars.status === 'error' && <InlineStatus tone="danger" text={t('errors.load')} />}
      {cars.status === 'loading' && !cars.stale && <div className="h-96 animate-pulse rounded-card bg-subtle" aria-busy="true" />}

      {list.length > 0 && (
        <>
          {/* Narrow screens: one card per car. */}
          <ul className="flex flex-col divide-y divide-divider rounded-card border border-divider bg-surface @3xl:hidden">
            {list.map((car) => {
              const state = todayState(car, bookings.data ?? [], blocks.data ?? [], now);
              return (
                <li key={car.id} className={`flex items-start gap-3 p-4 ${car.isActive ? '' : 'opacity-60'}`}>
                  <CarVisual body={car.category} photo={carPhotos(car.slug)[0]} rounded="md" className="w-16 shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-body-s">
                    <div>
                      <p className="font-semibold text-fg">{carName(car)}</p>
                      <p className="text-caption text-fg-secondary">
                        {t(`category.${car.category}`, { ns: 'common' })} · {car.year} · {car.branchName}
                      </p>
                    </div>
                    <p className="text-fg">
                      <span className="font-semibold">{formatPrice(car.dailyPrice, car.currency, 'en')}</span>{' '}
                      <span className="text-caption text-fg-secondary">
                        {car.dailyPriceOverride === null ? t('fleet.categoryPrice') : t('fleet.ownPrice')}
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <TodayBadge state={state} />
                      <span className="text-caption text-fg-secondary">
                        {t('fleet.columns.visible')}: {car.isActive ? t('fleet.shown') : t('fleet.hidden')}
                      </span>
                    </div>
                  </div>
                  {isAdmin && (
                    <Button variant="ghost" size="sm" onClick={() => setEditing(car)} aria-label={t('fleet.edit', { car: carName(car) })}>
                      <Pencil aria-hidden className="size-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="relative hidden overflow-x-auto rounded-card border border-divider bg-surface @3xl:block">
            <table className="w-full min-w-[46rem] text-left text-body-s">
              <thead className="border-b border-divider bg-subtle">
                <tr>
                  {(['car', 'branch', 'price', 'today', 'visible'] as const).map((col) => (
                    <th key={col} scope="col" className="px-4 py-3 text-overline text-fg-secondary">
                      {t(`fleet.columns.${col}`)}
                    </th>
                  ))}
                  <th scope="col">
                    <span className="sr-only">{t('fleet.columns.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {list.map((car) => {
                  const state = todayState(car, bookings.data ?? [], blocks.data ?? [], now);
                  return (
                    <tr key={car.id} className={car.isActive ? '' : 'opacity-60'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <CarVisual body={car.category} photo={carPhotos(car.slug)[0]} rounded="md" className="w-20 shrink-0" />
                          <div>
                            <p className="font-semibold text-fg">{carName(car)}</p>
                            <p className="text-caption text-fg-secondary">
                              {t(`category.${car.category}`, { ns: 'common' })} · {car.year}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-fg">{car.branchName}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-fg">{formatPrice(car.dailyPrice, car.currency, 'en')}</p>
                        <p className="text-caption text-fg-secondary">
                          {car.dailyPriceOverride === null ? t('fleet.categoryPrice') : t('fleet.ownPrice')}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <TodayBadge state={state} />
                      </td>
                      <td className="px-4 py-3 text-fg">{car.isActive ? t('fleet.shown') : t('fleet.hidden')}</td>
                      <td className="px-4 py-3 text-right">
                        {isAdmin && (
                          <Button variant="ghost" size="sm" onClick={() => setEditing(car)} aria-label={t('fleet.edit', { car: carName(car) })}>
                            <Pencil aria-hidden className="size-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {editing && branches.data && (
        <CarDrawer
          car={editing === 'new' ? null : editing}
          branches={branches.data}
          prices={prices.data ?? prices.stale ?? null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setSaved(true);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </div>
  );
}
