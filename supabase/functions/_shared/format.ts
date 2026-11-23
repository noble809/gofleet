// GENERATED from src/lib/format.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
import type { Currency, Lang } from './domain.ts';
import { LOCALES } from './locale.ts';

/**
 * Formatting at the edge, with Intl only (DESIGN.md §7):
 *   Price EN £145 · £1,500 · £700.00     FR 169 € · 1 750 € · 816,00 €
 *   Date  EN Fri 11 Dec, 10:00            FR ven. 11 déc., 10:00
 * Amounts are integer minor units; currency is never converted.
 */

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();

function numberFormat(key: string, locale: string, options: Intl.NumberFormatOptions) {
  let f = cache.get(key) as Intl.NumberFormat | undefined;
  if (!f) {
    f = new Intl.NumberFormat(locale, options);
    cache.set(key, f);
  }
  return f;
}

function dateFormat(key: string, locale: string, options: Intl.DateTimeFormatOptions) {
  let f = cache.get(key) as Intl.DateTimeFormat | undefined;
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    cache.set(key, f);
  }
  return f;
}

export interface PriceFormatOptions {
  /**
   * Always show minor units (£700.00 / 816,00 €), e.g. on the Pay button and receipts.
   * Otherwise whole amounts drop them (£145) and others keep them (£12.50).
   */
  exact?: boolean;
}

export function formatPrice(
  amountMinor: number,
  currency: Currency,
  lang: Lang,
  { exact = false }: PriceFormatOptions = {},
): string {
  if (!Number.isInteger(amountMinor)) {
    throw new TypeError(`Price must be integer minor units, got ${amountMinor}`);
  }
  const whole = amountMinor % 100 === 0;
  const digits = exact || !whole ? 2 : 0;
  const locale = LOCALES[lang].intl;
  return numberFormat(`p:${locale}:${currency}:${digits}`, locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amountMinor / 100);
}

export function formatNumber(value: number, lang: Lang): string {
  const locale = LOCALES[lang].intl;
  return numberFormat(`n:${locale}`, locale, {}).format(value);
}

/** "Fri 11 Dec, 10:00" / "ven. 11 déc., 10:00" — in the branch's time zone. */
export function formatDateTime(date: Date, lang: Lang, timeZone: string): string {
  const locale = LOCALES[lang].intl;
  return dateFormat(`dt:${locale}:${timeZone}`, locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/** "Fri 11 Dec" / "ven. 11 déc." */
export function formatDate(date: Date, lang: Lang, timeZone: string): string {
  const locale = LOCALES[lang].intl;
  return dateFormat(`d:${locale}:${timeZone}`, locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

/** "11 Dec 2026" / "11 déc. 2026" — used where the year matters (licence expiry, receipts). */
export function formatLongDate(date: Date, lang: Lang, timeZone: string): string {
  const locale = LOCALES[lang].intl;
  return dateFormat(`ld:${locale}:${timeZone}`, locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** "December 2026" / "décembre 2026" — calendar headers. */
export function formatMonthYear(date: Date, lang: Lang): string {
  const locale = LOCALES[lang].intl;
  return dateFormat(`my:${locale}`, locale, {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Weekday labels starting on Monday: ["Mon", "Tue", …] / ["lun.", "mar.", …]. */
export function weekdayLabels(lang: Lang, style: 'narrow' | 'short' | 'long' = 'short'): string[] {
  const locale = LOCALES[lang].intl;
  const f = dateFormat(`wd:${locale}:${style}`, locale, { timeZone: 'UTC', weekday: style });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i))));
}

/** "Friday 11 December 2026" / "vendredi 11 décembre 2026" for a "YYYY-MM-DD" date (calendar labels). */
export function formatFullDate(isoDate: string, lang: Lang): string {
  const locale = LOCALES[lang].intl;
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return dateFormat(`fd:${locale}`, locale, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "Fri 11 Dec" for a "YYYY-MM-DD" calendar date (no time zone shift). */
export function formatShortDate(isoDate: string, lang: Lang): string {
  const locale = LOCALES[lang].intl;
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  return dateFormat(`sd:${locale}`, locale, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
