import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatPrice, weekdayLabels } from './format';

// fr-FR uses a narrow no-break space (U+202F) between thousands and a
// no-break space (U+00A0) before €. Normalise for readable assertions.
const spaces = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');

describe('formatPrice', () => {
  it('formats GBP like the design', () => {
    expect(formatPrice(145_00, 'GBP', 'en')).toBe('£145');
    expect(formatPrice(1500_00, 'GBP', 'en')).toBe('£1,500');
    expect(formatPrice(700_00, 'GBP', 'en', { exact: true })).toBe('£700.00');
    expect(formatPrice(12_50, 'GBP', 'en')).toBe('£12.50');
  });

  it('formats EUR like the design', () => {
    expect(spaces(formatPrice(169_00, 'EUR', 'fr'))).toBe('169 €');
    expect(spaces(formatPrice(1750_00, 'EUR', 'fr'))).toBe('1 750 €');
    expect(spaces(formatPrice(816_00, 'EUR', 'fr', { exact: true }))).toBe('816,00 €');
  });

  it('keeps no-break spaces so "€" never wraps onto its own line', () => {
    expect(formatPrice(169_00, 'EUR', 'fr')).toBe('169\u00a0€');
  });

  it('never converts: the currency is whatever the price is in', () => {
    expect(formatPrice(145_00, 'GBP', 'fr')).toContain('£');
  });

  it('rejects non-integer minor units', () => {
    expect(() => formatPrice(1.5, 'GBP', 'en')).toThrow(TypeError);
  });
});

describe('formatDateTime', () => {
  const pickup = new Date('2026-12-11T10:00:00Z'); // 10:00 London, 11:00 Paris

  it('EN: Fri 11 Dec, 10:00 in the branch time zone', () => {
    expect(formatDateTime(pickup, 'en', 'Europe/London')).toBe('Fri 11 Dec, 10:00');
  });

  it('FR: ven. 11 déc., 10:00 in the branch time zone', () => {
    expect(formatDateTime(new Date('2026-12-11T09:00:00Z'), 'fr', 'Europe/Paris')).toBe('ven. 11 déc., 10:00');
  });

  it('uses 24-hour time', () => {
    expect(formatDateTime(new Date('2026-12-11T18:30:00Z'), 'en', 'Europe/London')).toBe('Fri 11 Dec, 18:30');
  });

  it('formats a date without time', () => {
    expect(formatDate(pickup, 'en', 'Europe/London')).toBe('Fri 11 Dec');
    expect(formatDate(pickup, 'fr', 'Europe/Paris')).toBe('ven. 11 déc.');
  });
});

describe('weekdayLabels', () => {
  it('starts on Monday in both locales', () => {
    expect(weekdayLabels('en')[0]).toBe('Mon');
    expect(weekdayLabels('fr')[0]).toBe('lun.');
    expect(weekdayLabels('en')).toHaveLength(7);
  });
});
