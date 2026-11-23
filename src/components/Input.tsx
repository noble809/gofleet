import { AlertCircle } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { fieldControlClasses } from './fieldStyles';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: ReactNode;
  /** Error text: shown with an icon, linked with aria-describedby, sets aria-invalid. */
  error?: string;
  hint?: ReactNode;
  icon?: ReactNode;
  hideLabel?: boolean;
}

export function Input({ label, error, hint, icon, hideLabel, className = '', id: idProp, ...props }: InputProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-caption text-fg-secondary'}>
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-accent [&>svg]:size-4.5">
            {icon}
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={fieldControlClasses(Boolean(error), Boolean(icon))}
          {...props}
        />
      </div>
      {hint && !error && (
        <p id={hintId} className="text-caption text-fg-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-caption text-status-danger">
          <AlertCircle aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
          {error}
        </p>
      )}
    </div>
  );
}
