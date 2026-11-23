import { Clock } from 'lucide-react';
import { useId } from 'react';
import { fieldControlClasses } from '@/components/fieldStyles';

interface DateTimeFieldProps {
  legend: string;
  dateLabel: string;
  timeLabel: string;
  date: string;
  time: string;
  min: string;
  slots: string[];
  onDate: (value: string) => void;
  onTime: (value: string) => void;
  error?: string;
  className?: string;
}

/** A date input + half-hour time select, grouped under one legend ("Pick-up", "Return"). */
export function DateTimeField({ legend, dateLabel, timeLabel, date, time, min, slots, onDate, onTime, error, className = '' }: DateTimeFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <fieldset className={`flex min-w-0 flex-col gap-1.5 ${className}`} aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1.5 text-caption text-fg-secondary">{legend}</legend>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <div className="relative">
          <label htmlFor={`${id}-date`} className="sr-only">
            {dateLabel}
          </label>
          <input
            id={`${id}-date`}
            type="date"
            value={date}
            min={min}
            required
            onChange={(e) => onDate(e.target.value)}
            aria-invalid={error ? true : undefined}
            className={`${fieldControlClasses(Boolean(error), false)} min-w-0 pr-2.5`}
          />
        </div>
        <div className="relative">
          <label htmlFor={`${id}-time`} className="sr-only">
            {timeLabel}
          </label>
          <Clock aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-accent" strokeWidth={1.75} />
          <select
            id={`${id}-time`}
            value={time}
            onChange={(e) => onTime(e.target.value)}
            className={`${fieldControlClasses(Boolean(error), false)} appearance-none pr-2.5 pl-9`}
          >
            {slots.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p id={errorId} className="text-caption text-status-danger" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
