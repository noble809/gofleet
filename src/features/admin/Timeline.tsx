import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { carName } from '@/lib/car';
import { formatShortDate } from '@/lib/format';
import type { AdminBooking, AdminCar, MaintenanceBlock } from '@/types/admin';
import { barKind, placeBar, type BarKind } from './timelineLayout';

const BAR_STYLE: Record<BarKind, string> = {
  booked: 'bg-accent-light text-on-accent',
  onRent: 'bg-data-neutral text-page',
  held: 'border border-dashed border-accent bg-accent-soft text-fg',
  returned: 'bg-subtle text-fg-secondary',
  maintenance: 'bg-status-danger text-page',
};

const LEGEND: BarKind[] = ['booked', 'onRent', 'held', 'returned', 'maintenance'];

interface TimelineProps {
  cars: AdminCar[];
  bookings: AdminBooking[];
  blocks: MaintenanceBlock[];
  /** "YYYY-MM-DD" per column. */
  columns: string[];
  /** Today's date for highlighting (London and Paris share the date almost all day). */
  today: string;
}

/**
 * Availability timeline (DESIGN.md §6): one lane per car, one column per day; bars for
 * Booked (goldLight), On rent (ink) and Maintenance (danger); today highlighted.
 * Each bar is a link with a full text label, so the grid reads without colour.
 */
export function Timeline({ cars, bookings, blocks, columns, today }: TimelineProps) {
  const { t } = useTranslation('admin');
  // The car lane is narrower on small screens (--lane / --lane-min are set responsively below).
  // Day columns are at least 3rem; the grid never sizes to its bar labels, which truncate instead.
  const template = { gridTemplateColumns: `var(--lane) repeat(${columns.length}, minmax(3rem, 1fr))` };
  const minWidth = { minWidth: `calc(var(--lane-min) + ${columns.length} * 3rem)` };
  const kindLabel = (kind: BarKind) => t(`availability.legend.${kind}`);

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-4 text-caption text-fg-secondary">
        {LEGEND.map((kind) => (
          <li key={kind} className="flex items-center gap-2">
            <span aria-hidden className={`h-3 w-6 rounded-sm ${BAR_STYLE[kind]}`} />
            {kindLabel(kind)}
          </li>
        ))}
      </ul>

      <div
        className="relative overflow-x-auto rounded-card border border-divider bg-surface [--lane-min:8.5rem] [--lane:8.5rem] @2xl:[--lane-min:11rem] @2xl:[--lane:minmax(11rem,14rem)]"
        role="region" aria-label={t('availability.grid')} tabIndex={0}>
        <div style={minWidth}>
          <div className="grid border-b border-divider" style={template}>
            <div className="sticky left-0 z-10 bg-surface" />
            {columns.map((day) => (
              <div
                key={day}
                className={`px-1 py-2 text-center text-caption ${day === today ? 'bg-accent-soft font-semibold text-fg' : 'text-fg-secondary'}`}
              >
                {formatShortDate(day, 'en').replace(/ /, ' ')}
              </div>
            ))}
          </div>

          {cars.map((car) => {
            const tz = bookings.find((b) => b.carId === car.id)?.branch.timezone ?? (car.currency === 'EUR' ? 'Europe/Paris' : 'Europe/London');
            const bars = [
              ...bookings
                .filter((b) => b.carId === car.id)
                .map((b) => ({ key: b.id, kind: barKind(b.status), from: b.pickupAt, to: b.returnAt, booking: b, reason: '' })),
              ...blocks
                .filter((m) => m.carId === car.id)
                .map((m) => ({ key: m.id, kind: 'maintenance' as const, from: m.from, to: m.to, booking: null, reason: m.reason })),
            ].filter((bar): bar is typeof bar & { kind: BarKind } => bar.kind !== null);

            return (
              <div key={car.id} className="grid border-b border-divider last:border-b-0" style={template}>
                <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-divider bg-surface px-3 py-2" style={{ gridRow: 1 }}>
                  <p className="text-body-s-medium text-fg">{carName(car)}</p>
                  <p className="text-caption text-fg-secondary">{car.branchName}</p>
                </div>
                {columns.map((day, i) => (
                  <div
                    key={day}
                    aria-hidden
                    className={`border-r border-divider last:border-r-0 ${day === today ? 'bg-accent-soft/60' : ''}`}
                    style={{ gridRow: 1, gridColumn: i + 2 }}
                  />
                ))}
                {bars.map((bar) => {
                  const place = placeBar(bar.from, bar.to, columns, tz);
                  if (!place) return null;
                  const label = t('availability.barLabel', {
                    car: carName(car),
                    kind: bar.booking ? `${kindLabel(bar.kind)} (${bar.booking.reference}, ${bar.booking.contactName})` : `${kindLabel(bar.kind)}: ${bar.reason}`,
                    from: formatShortDate(columns[place.start]!, 'en'),
                    to: formatShortDate(columns[place.start + place.span - 1]!, 'en'),
                  });
                  const className = `relative z-0 my-2 flex min-h-8 items-center overflow-hidden px-2 text-caption font-semibold whitespace-nowrap ${BAR_STYLE[bar.kind]} ${
                    place.clippedStart ? 'rounded-l-none' : 'rounded-l-sm'
                  } ${place.clippedEnd ? 'rounded-r-none' : 'rounded-r-sm'} mx-0.5`;
                  const style = { gridRow: 1, gridColumn: `${place.start + 2} / span ${place.span}` };
                  return bar.booking ? (
                    <Link key={bar.key} to={`/admin/bookings/${bar.booking.reference}`} aria-label={label} title={label} className={`${className} hover:opacity-90`} style={style}>
                      <span aria-hidden className="truncate">
                        {bar.booking.contactName}
                      </span>
                    </Link>
                  ) : (
                    <div key={bar.key} role="img" aria-label={label} title={label} className={className} style={style}>
                      <span aria-hidden className="truncate">
                        {bar.reason || kindLabel('maintenance')}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
