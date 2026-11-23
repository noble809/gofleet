import { AlertCircle, Check } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  error?: string;
}

export function Checkbox({ label, error, checked, className = '', id: idProp, ...input }: CheckboxProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const errorId = `${id}-error`;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-body-s text-fg">
        <span className="relative mt-0.5 flex size-5 shrink-0">
          <input
            id={id}
            type="checkbox"
            checked={checked}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={`peer size-5 cursor-pointer appearance-none rounded-sm border-[1.5px] bg-surface checked:border-accent checked:bg-accent ${
              error ? 'border-status-danger' : 'border-fg-tertiary'
            }`}
            {...input}
          />
          <Check
            aria-hidden
            className="pointer-events-none absolute inset-0.5 hidden size-4 text-on-accent peer-checked:block"
            strokeWidth={2.5}
          />
        </span>
        <span>{label}</span>
      </label>
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-caption text-status-danger">
          <AlertCircle aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
          {error}
        </p>
      )}
    </div>
  );
}
