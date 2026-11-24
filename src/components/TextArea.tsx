import { useId, type ReactNode, type TextareaHTMLAttributes } from 'react';

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: ReactNode;
  error?: string;
}

export function TextArea({ label, error, className = '', id: idProp, ...props }: TextAreaProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-caption text-fg-secondary">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`min-h-28 w-full rounded-control border bg-surface px-3.5 py-3 text-body-m text-fg focus:border-accent focus:shadow-[0_0_0_0.5px_var(--accent)] focus-visible:outline-none ${
          error ? 'border-status-danger' : 'border-divider'
        }`}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="text-caption text-status-danger">
          {error}
        </p>
      )}
    </div>
  );
}
