import type { InputHTMLAttributes, ReactNode } from 'react';

interface OptionCardProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'title'> {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** Right-hand content, e.g. a price. */
  aside?: ReactNode;
  /** Small tag such as "Recommended". */
  badge?: ReactNode;
}

/**
 * Option card — a real radio button styled as a card: icon, title, description.
 * Selected = 1.5px gold border on accent/soft. Group several in a <fieldset>.
 */
export function OptionCard({ title, description, icon, aside, badge, checked, className = '', ...input }: OptionCardProps) {
  return (
    <label
      className={`relative flex cursor-pointer gap-4 rounded-md border-[1.5px] p-5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
        checked ? 'border-accent bg-accent-soft' : 'border-divider bg-surface hover:border-fg-tertiary'
      } ${className}`}
    >
      <input type="radio" checked={checked} className="peer sr-only" {...input} />
      <span
        aria-hidden
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-pill border-[1.5px] ${
          checked ? 'border-accent' : 'border-fg-tertiary'
        }`}
      >
        {checked && <span className="size-2.5 rounded-pill bg-accent" />}
      </span>
      {icon && (
        <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-md bg-subtle text-accent sm:flex [&>svg]:size-5">
          {icon}
        </span>
      )}
      {/* Mobile: price under the text, so French copy isn't squeezed into a narrow column. */}
      <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-title text-fg">{title}</span>
            {badge && (
              <span className="rounded-sm bg-accent px-2 py-0.5 text-caption font-semibold text-on-accent">{badge}</span>
            )}
          </span>
          {description && <span className="text-body-s text-fg-secondary">{description}</span>}
        </span>
        {aside && <span className="shrink-0 text-body-s-medium text-fg sm:text-right">{aside}</span>}
      </span>
    </label>
  );
}
