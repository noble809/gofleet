/**
 * Light / Dark / System theme (DESIGN.md §13).
 * "system" = no data-theme attribute, so tokens.css follows prefers-color-scheme.
 * The inline script in index.html applies the saved choice before first paint.
 */
import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_STORAGE_KEY = 'gofleet-theme';

const listeners = new Set<() => void>();

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

export function setThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Storage blocked: still apply for this page view.
  }
  if (choice === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, readChoice, () => 'system');
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

function subscribeResolved(listener: () => void) {
  const unsubscribe = subscribe(listener);
  const mq = darkQuery();
  mq.addEventListener('change', listener);
  return () => {
    unsubscribe();
    mq.removeEventListener('change', listener);
  };
}

/** The theme actually showing — e.g. for Stripe Elements appearance ('stripe' / 'night'). */
export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(
    subscribeResolved,
    () => {
      const choice = readChoice();
      if (choice !== 'system') return choice;
      return darkQuery().matches ? 'dark' : 'light';
    },
    () => 'light',
  );
}
