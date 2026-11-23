import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  /** Accessible names, e.g. "Remove a child seat" / "Add a child seat". */
  decreaseLabel: string;
  increaseLabel: string;
  /** Names the current value, e.g. "Child seats: 1". */
  valueLabel: string;
}

/** Quantity stepper — a pill with − / value / +. Buttons are 44×44 touch targets. */
export function QuantityStepper({ value, min = 0, max, onChange, decreaseLabel, increaseLabel, valueLabel }: QuantityStepperProps) {
  const button =
    'flex size-11 items-center justify-center rounded-pill bg-subtle text-fg transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="inline-flex items-center gap-1 rounded-pill border border-divider bg-surface p-0.5">
      <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={decreaseLabel}>
        <Minus aria-hidden className="size-4" strokeWidth={2} />
      </button>
      <output aria-live="polite" aria-label={valueLabel} className="w-8 text-center text-title text-fg">
        {value}
      </output>
      <button type="button" className={button} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={increaseLabel}>
        <Plus aria-hidden className="size-4" strokeWidth={2} />
      </button>
    </div>
  );
}
