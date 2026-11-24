import { Search, Truck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { StatusBadge } from '@/components/StatusBadge';
import { ALL_STATUSES } from '@/lib/bookingStatus';
import { carName } from '@/lib/car';
import { formatDateTime, formatPrice } from '@/lib/format';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import type { AdminBooking } from '@/types/admin';
import type { BookingStatus } from '@/types/domain';
import { LicenceBadge } from './LicenceBadge';
import { daysAround, useAdminBookings } from './useAdminData';

const ENGLAND = new Set(['LON', 'LHR', 'MAN']);

function matches(b: AdminBooking, q: string, status: string, market: string) {
  const query = q.trim().toLowerCase();
  return (
    (!status || b.status === status) &&
    (!market || (market === 'GB') === ENGLAND.has(b.branch.code)) &&
    (!query ||
      b.reference.toLowerCase().includes(query) ||
      b.contactName.toLowerCase().includes(query) ||
      b.contactEmail.toLowerCase().includes(query))
  );
}

/** All bookings (staff): search and filters live in the URL. */
export function BookingsPage() {
  const { t } = useTranslation('admin');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const market = params.get('market') ?? '';
  const [range] = useState(() => daysAround(Date.now(), 30, 90));
  const bookings = useAdminBookings(range);
  useDocumentTitle(t('meta', { page: t('bookings.title') }));

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const rows = (bookings.data ?? []).filter((b) => matches(b, q, status, market));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-l text-fg">{t('bookings.title')}</h1>
        <p className="text-body-s text-fg-secondary">{t('bookings.window')}</p>
      </header>

      <div className="grid gap-4 @3xl:grid-cols-[2fr_1fr_1fr]">
        <Input
          label={t('bookings.search')}
          placeholder={t('bookings.searchHint')}
          icon={<Search />}
          type="search"
          value={q}
          onChange={(e) => set('q', e.target.value)}
        />
        <Select label={t('bookings.status')} value={status} onChange={(e) => set('status', e.target.value)}>
          <option value="">{t('bookings.allStatuses')}</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s as BookingStatus}`, { ns: 'common' })}
            </option>
          ))}
        </Select>
        <Select label={t('bookings.market')} value={market} onChange={(e) => set('market', e.target.value)}>
          <option value="">{t('bookings.allMarkets')}</option>
          <option value="GB">{t('bookings.england')}</option>
          <option value="FR">{t('bookings.france')}</option>
        </Select>
      </div>

      {bookings.status === 'error' && <InlineStatus tone="danger" text={t('errors.load')} />}
      {bookings.status === 'loading' && <div className="h-96 animate-pulse rounded-card bg-subtle" aria-busy="true" />}

      {bookings.status === 'success' && (
        <>
          <p className="text-body-s-medium text-fg" aria-live="polite">
            {t('bookings.count', { count: rows.length })}
          </p>
          {rows.length === 0 ? (
            <p className="rounded-card border border-dashed border-divider p-6 text-body-m text-fg-secondary">{t('bookings.empty')}</p>
          ) : (
            <>
              {/* Narrow screens: one card per booking, the whole card links to the detail. */}
              <ul className="flex flex-col divide-y divide-divider rounded-card border border-divider bg-surface @3xl:hidden">
                {rows.map((b) => (
                  <li key={b.id}>
                    <Link to={`/admin/bookings/${b.reference}`} className="flex flex-col gap-2 p-4 text-body-s hover:bg-subtle">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold whitespace-nowrap text-fg">{b.reference}</span>
                        <StatusBadge status={b.status} />
                      </span>
                      <span className="flex flex-col">
                        <span className="text-fg">{b.contactName}</span>
                        <span className="flex items-center gap-1 text-caption text-fg-secondary">
                          {carName(b.car)} · {b.pickupType === 'delivery' && <Truck aria-label={t('bookings.delivery')} className="size-3.5" strokeWidth={1.75} />}
                          {b.branch.name}
                        </span>
                      </span>
                      <span className="text-fg">
                        {formatDateTime(b.pickupAt, 'en', b.branch.timezone)} → {formatDateTime(b.returnAt, 'en', b.branch.timezone)}
                      </span>
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        {b.status === 'cancelled' ? <span /> : <LicenceBadge status={b.licenceStatus} />}
                        <span className="font-semibold text-fg">{formatPrice(b.total, b.currency, 'en', { exact: true })}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="relative hidden overflow-x-auto rounded-card border border-divider bg-surface @3xl:block">
                <table className="w-full min-w-[56rem] text-left text-body-s">
                  <thead className="border-b border-divider bg-subtle">
                    <tr>
                      {(['reference', 'customer', 'car', 'pickup', 'return', 'status', 'licence', 'total'] as const).map((col) => (
                        <th key={col} scope="col" className={`px-4 py-3 text-overline text-fg-secondary ${col === 'total' ? 'text-right' : ''}`}>
                          {t(`bookings.columns.${col}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {rows.map((b) => (
                      <tr key={b.id} className="hover:bg-subtle">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Link to={`/admin/bookings/${b.reference}`} className="rounded-sm font-semibold text-fg underline-offset-2 hover:underline">
                            {b.reference}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-fg">{b.contactName}</p>
                          <p className="text-caption text-fg-secondary">{b.contactEmail}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-fg">{carName(b.car)}</p>
                          <p className="flex items-center gap-1 text-caption text-fg-secondary">
                            {b.pickupType === 'delivery' && <Truck aria-label={t('bookings.delivery')} className="size-3.5 shrink-0" strokeWidth={1.75} />}
                            {b.branch.name}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-fg">{formatDateTime(b.pickupAt, 'en', b.branch.timezone)}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-fg">{formatDateTime(b.returnAt, 'en', b.branch.timezone)}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-4 py-3">
                          {b.status === 'cancelled' ? <span className="text-fg-secondary">—</span> : <LicenceBadge status={b.licenceStatus} />}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap text-fg">{formatPrice(b.total, b.currency, 'en', { exact: true })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
