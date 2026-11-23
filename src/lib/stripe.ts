import { loadStripe, type Appearance, type Stripe } from '@stripe/stripe-js';

const key = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

/** Test mode only (CLAUDE.md): a live key is refused here as well as on the server. */
export const stripeKeyIsTest = Boolean(key && key.startsWith('pk_test_'));

let promise: Promise<Stripe | null> | null = null;

export function getStripe(): Promise<Stripe | null> | null {
  if (!stripeKeyIsTest) {
    if (key) console.error('GoFleet only runs Stripe in test mode: use a pk_test_ key.');
    return null;
  }
  promise ??= loadStripe(key!);
  return promise;
}

/** Read a design token's resolved value, so Stripe Elements match the site in both themes. */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Stripe Elements appearance: 'stripe' in light, 'night' in dark, with GoFleet variables. */
export function stripeAppearance(theme: 'light' | 'dark'): Appearance {
  return {
    theme: theme === 'dark' ? 'night' : 'stripe',
    variables: {
      colorPrimary: token('--accent'),
      colorBackground: token('--bg-surface'),
      colorText: token('--text-primary'),
      colorTextSecondary: token('--text-secondary'),
      colorDanger: token('--status-danger'),
      fontFamily: token('--font-body'),
      fontSizeBase: '16px',
      borderRadius: '8px',
      spacingUnit: '4px',
    },
    rules: {
      '.Input': { borderColor: token('--border-default'), boxShadow: 'none' },
      '.Input:focus': { borderColor: token('--accent'), boxShadow: `0 0 0 0.5px ${token('--accent')}` },
    },
  };
}

export const STRIPE_FONTS = [
  { cssSrc: 'https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap' },
];
