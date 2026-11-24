import { Banknote, CalendarClock, Car, IdCard } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ButtonLink';
import { InlineStatus } from '@/components/InlineStatus';
import { formatLongDate, formatPrice } from '@/lib/format';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useNow } from '@/lib/useNow';
import type { Currency } from '@/types/domain';
import { dashboardStats } from './dashboard';
import { StatTile } from './StatTile';
import { TodayList } from './TodayList';
import { daysAround, useAdminBookings } from './useAdminData';

/** Screen 11 — today's pick-ups, deliveries and returns, and the week ahead. */
export function DashboardPage() {
  const { t } = useTranslation('admin');
  const now = useNow();
  const [range] = useState(() => daysAround(Date.now(), 2, 9));
  const bookings = useAdminBookings(range);
  useDocumentTitle(t('meta', { page: t('dashboard.title') }));

  const stats = bookings.data ? dashboardStats(bookings.data, new Date(now)) : null;
  const revenue = stats
    ? (Object.entries(stats.next7Days.revenue) as Array<[Currency, number]>)
        .map(([currency, amount]) => formatPrice(amount, currency, 'en'))
        .join(' · ') || formatPrice(0, 'GBP', 'en')
    : '—';

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-overline text-fg-accent">
            {t('dashboard.overline', { date: formatLongDate(new Date(now), 'en', 'Europe/London') })}
          </p>
          <h1 className="text-heading-l text-fg">{t('dashboard.title')}</h1>
        </div>
        <ButtonLink to="/admin/bookings" variant="secondary" size="sm">
          {t('dashboard.viewAll')}
        </ButtonLink>
      </header>

      {bookings.status === 'error' && <InlineStatus tone="danger" text={t('errors.load')} />}
      {bookings.status === 'loading' && <div className="h-64 animate-pulse rounded-card bg-subtle" aria-busy="true" />}

      {stats && (
        <>
          <div className="grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-4">
            <StatTile icon={<Car />} label={t('dashboard.onRent')} value={stats.onRent} />
            <StatTile icon={<CalendarClock />} label={t('dashboard.next7')} value={stats.next7Days.count} />
            <StatTile
              icon={<IdCard />}
              label={t('dashboard.licences')}
              hint={t('dashboard.licencesHint')}
              value={stats.licencesToCheck.length}
            />
            <StatTile icon={<Banknote />} label={t('dashboard.revenue')} value={<span className="text-heading-m">{revenue}</span>} />
          </div>

          <div className="grid gap-4 @5xl:grid-cols-3">
            <TodayList title={t('dashboard.pickups')} bookings={stats.pickupsToday} time="pickup" />
            <TodayList title={t('dashboard.deliveries')} bookings={stats.deliveriesToday} time="pickup" />
            <TodayList title={t('dashboard.returns')} bookings={stats.returnsToday} time="return" />
          </div>

          {stats.licencesToCheck.length > 0 && (
            <TodayList title={t('dashboard.licences')} bookings={stats.licencesToCheck} time="pickup" />
          )}
        </>
      )}
    </div>
  );
}
