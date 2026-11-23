import type { Lang } from '@/types/domain';
import { LOCALES } from './locale';

/**
 * Licence-issuing countries offered in the driver step (ISO 3166-1 alpha-2).
 * Names come from Intl.DisplayNames, so they're translated without copy files.
 */
const CODES = [
  'GB', 'FR', 'IE', 'BE', 'LU', 'NL', 'DE', 'CH', 'AT', 'ES', 'PT', 'IT', 'MC', 'DK', 'SE', 'NO', 'FI',
  'IS', 'PL', 'CZ', 'GR', 'US', 'CA', 'AU', 'NZ', 'JP', 'ZA', 'AE', 'SG',
];

export function countryOptions(lang: Lang): Array<{ code: string; name: string }> {
  const names = new Intl.DisplayNames([LOCALES[lang].intl], { type: 'region' });
  const collator = new Intl.Collator(LOCALES[lang].intl);
  return CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => collator.compare(a.name, b.name));
}
