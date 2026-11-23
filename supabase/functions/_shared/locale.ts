// GENERATED from src/lib/locale.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
import type { Country, Currency, Lang } from './domain.ts';

/**
 * Each locale fixes language, country (branches) and currency together.
 * EN → en-GB, GBP, England branches. FR → fr-FR, EUR, France branches.
 */
export interface LocaleConfig {
  lang: Lang;
  /** BCP 47 tag for Intl and <html lang> */
  intl: string;
  country: Country;
  currency: Currency;
  timezone: string;
}

export const LOCALES: Record<Lang, LocaleConfig> = {
  en: { lang: 'en', intl: 'en-GB', country: 'GB', currency: 'GBP', timezone: 'Europe/London' },
  fr: { lang: 'fr', intl: 'fr-FR', country: 'FR', currency: 'EUR', timezone: 'Europe/Paris' },
};

export const SUPPORTED_LANGS = Object.keys(LOCALES) as Lang[];
export const DEFAULT_LANG: Lang = 'en';

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && value in LOCALES;
}

export function localeFor(lang: Lang): LocaleConfig {
  return LOCALES[lang];
}

export function currencyForCountry(country: Country): Currency {
  return country === 'GB' ? 'GBP' : 'EUR';
}

/** Pick a starting language from the browser (first visit to "/"). */
export function detectLang(languages: readonly string[] | undefined): Lang {
  for (const tag of languages ?? []) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return DEFAULT_LANG;
}

/** Routes whose content belongs to one market (a specific car, a booking in progress). */
const MARKET_SPECIFIC = /^\/(fleet\/[^/]+|book\/.*)\/?$/;
/** Search params that make sense in either market. Branch, address and price don't. */
const PORTABLE_PARAMS = ['from', 'to', 'mode', 'category', 'seats', 'transmission'];

/**
 * Where the EN · £ / FR · € switch should go.
 * The switch changes language *and* market (country, branches, currency), so:
 * - a page about one car (it lives at a branch in one country) can't simply be
 *   re-prefixed: send the visitor to the other market's fleet instead;
 * - market-specific search params (branch, delivery address, max price in the
 *   old currency) are dropped; dates and filters carry over.
 */
export function switchLocalePath(pathname: string, search: string, target: Lang): string {
  const rest = pathname.replace(/^\/(en|fr)(?=\/|$)/, '') || '/';
  const params = new URLSearchParams(search);
  const keep = new URLSearchParams();
  for (const key of PORTABLE_PARAMS) {
    const value = params.get(key);
    if (value) keep.set(key, value);
  }
  const qs = keep.toString();
  const suffix = qs ? `?${qs}` : '';

  if (MARKET_SPECIFIC.test(rest)) return `/${target}/fleet${suffix}`;
  return `/${target}${rest === '/' ? '' : rest}${suffix}`;
}
