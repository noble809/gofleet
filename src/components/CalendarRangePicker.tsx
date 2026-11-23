import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { addMonths, monthGrid, monthOf, moveFocus, nextRange } from '@/features/booking/calendar';
import { formatFullDate, formatMonthYear, weekdayLabels } from '@/lib/format';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { useLang } from '@/i18n/useLang';

interface CalendarRangePickerProps {
  start: string | null;
  end: string | null;
  /** Earliest selectable date, "YYYY-MM-DD". */
  min: string;
  onChange: (range: { start: string; end: string | null }) => void;
  /** Accessible name for the whole picker, e.g. "Rental dates". */
  label: string;
}

/**
 * Calendar range picker (DESIGN.md §6): weeks start on Monday; pick-up and return are
 * ink circles, the days between sit on an accent/soft band. One month on mobile, two
 * from tablet up. Keyboard: arrows, Home/End, PageUp/PageDown, Enter/Space to pick.
 */
export function CalendarRangePicker({ start, end, min, onChange, label }: CalendarRangePickerProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const twoMonths = useMediaQuery('(min-width: 40rem)');
  const [view, setView] = useState(monthOf(start ?? min));
  const [focus, setFocus] = useState(start ?? min);
  const [keyboard, setKeyboard] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const months = twoMonths ? [view, addMonths(view, 1)] : [view];
  const weekdays = weekdayLabels(lang, 'short');
  const weekdaysLong = weekdayLabels(lang, 'long');

  // Move DOM focus with the roving tab stop, but only after keyboard navigation.
  useEffect(() => {
    if (!keyboard) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${focus}"]`)?.focus();
  }, [focus, keyboard, view]);

  function show(date: string) {
    const lastShown = addMonths(view, months.length - 1);
    if (monthOf(date) < view) setView(monthOf(date));
    else if (monthOf(date) > lastShown) setView(addMonths(monthOf(date), -(months.length - 1)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const next = moveFocus(date, event.key);
    if (!next) return;
    event.preventDefault();
    const target = next < min ? min : next;
    setKeyboard(true);
    setFocus(target);
    show(target);
  }

  function pick(date: string) {
    setFocus(date);
    onChange(nextRange(start, end, date));
  }

  return (
    <div role="group" aria-label={label} ref={grid} className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView(addMonths(view, -1))}
          disabled={view <= monthOf(min)}
          aria-label={t('calendar.previous')}
          className="flex size-11 items-center justify-center rounded-pill text-fg hover:bg-subtle disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
        <p className="sr-only" aria-live="polite">
          {months.map((m) => formatMonthYear(new Date(`${m}-01T00:00:00Z`), lang)).join(' – ')}
        </p>
        <button
          type="button"
          onClick={() => setView(addMonths(view, 1))}
          aria-label={t('calendar.next')}
          className="flex size-11 items-center justify-center rounded-pill text-fg hover:bg-subtle"
        >
          <ChevronRight aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      <div className={`grid gap-8 ${twoMonths ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {months.map((month) => {
          const title = formatMonthYear(new Date(`${month}-01T00:00:00Z`), lang);
          return (
            <table key={month} role="grid" aria-label={title} className="w-full border-collapse">
              <caption className="mb-3 text-center text-title text-fg first-letter:uppercase">{title}</caption>
              <thead>
                <tr>
                  {weekdays.map((day, i) => (
                    <th key={day} scope="col" abbr={weekdaysLong[i]} className="pb-2 text-caption font-normal text-fg-secondary">
                      {day.replace('.', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthGrid(month).map((week, w) => (
                  <tr key={w}>
                    {week.map((date, d) => {
                      if (!date) return <td key={d} />;
                      const disabled = date < min;
                      const isStart = date === start;
                      const isEnd = date === end;
                      const inRange = Boolean(start && end && date > start && date < end);
                      const band = inRange
                        ? 'bg-accent-soft'
                        : isStart && end && end !== start
                          ? 'bg-linear-to-r from-transparent from-50% to-accent-soft to-50%'
                          : isEnd && start !== end
                            ? 'bg-linear-to-r from-accent-soft from-50% to-transparent to-50%'
                            : '';
                      const marker = isStart ? t('calendar.pickup') : isEnd ? t('calendar.return') : '';
                      return (
                        <td key={date} role="gridcell" aria-selected={isStart || isEnd || inRange} className={`p-0 ${band}`}>
                          <button
                            type="button"
                            data-date={date}
                            disabled={disabled}
                            tabIndex={date === focus ? 0 : -1}
                            aria-label={`${formatFullDate(date, lang)}${marker ? `, ${marker}` : ''}`}
                            aria-pressed={isStart || isEnd}
                            onClick={() => pick(date)}
                            onKeyDown={(e) => onKeyDown(e, date)}
                            className={`mx-auto flex size-11 items-center justify-center rounded-pill text-body-s-medium transition-colors disabled:cursor-not-allowed disabled:text-fg-tertiary disabled:line-through ${
                              isStart || isEnd
                                ? 'bg-action text-on-action'
                                : inRange
                                  ? 'text-fg hover:bg-surface'
                                  : 'text-fg hover:bg-subtle'
                            }`}
                          >
                            {Number(date.slice(8, 10))}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        })}
      </div>
    </div>
  );
}
