export type ButtonVariant = 'primary' | 'gold' | 'secondary' | 'ghost' | 'onDark';
export type ButtonSize = 'md' | 'sm';

const base =
  'inline-flex items-center justify-center gap-2 rounded-control text-button transition-[background-color,border-color,opacity] duration-150 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-action text-on-action hover:opacity-90',
  // The single most important action on a screen. Ink text in both modes.
  gold: 'bg-accent text-on-accent hover:bg-accent-light',
  secondary: 'border border-action text-fg hover:bg-subtle',
  ghost: 'text-fg hover:bg-subtle',
  onDark: 'border border-fg-inverse text-fg-inverse hover:bg-inverse-raised',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-12 px-6.5 py-3.75',
  sm: 'min-h-11 px-4 py-2.5',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', fullWidth = false): string {
  return `${base} ${variants[variant]} ${sizes[size]}${fullWidth ? ' w-full' : ''}`;
}
