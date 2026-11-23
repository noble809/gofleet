/** Shared look for Input / Select: Default, Focused (gold 1.5px), Error (danger + helper). */
export function fieldControlClasses(invalid: boolean, withIcon: boolean): string {
  return [
    'block w-full min-h-12 rounded-control border bg-surface text-body-m text-fg placeholder:text-fg-tertiary',
    'px-3.5 py-3 transition-[border-color,box-shadow]',
    'focus-visible:outline-none focus:border-accent focus:shadow-[0_0_0_0.5px_var(--accent)]',
    'disabled:cursor-not-allowed disabled:opacity-60',
    withIcon ? 'pl-10' : '',
    invalid ? 'border-status-danger' : 'border-divider',
  ].join(' ');
}
