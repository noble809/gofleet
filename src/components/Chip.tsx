import type { ButtonHTMLAttributes } from 'react';

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> {
  selected?: boolean;
}

/** Filter / category chip. Selected = ink fill, white text. State is announced via aria-pressed. */
export function Chip({ selected = false, className = '', type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 text-body-s-medium whitespace-nowrap transition-colors ${
        selected
          ? 'border-action bg-action text-on-action'
          : 'border-divider bg-surface text-fg hover:border-action'
      } ${className}`}
      {...props}
    />
  );
}
