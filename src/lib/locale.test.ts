import { describe, expect, it } from 'vitest';
import { currencyForCountry, detectLang, LOCALES, switchLocalePath } from './locale';

describe('locales', () => {
  it('ties language, country and currency together', () => {
    expect(LOCALES.en).toMatchObject({ intl: 'en-GB', country: 'GB', currency: 'GBP' });
    expect(LOCALES.fr).toMatchObject({ intl: 'fr-FR', country: 'FR', currency: 'EUR' });
    expect(currencyForCountry('GB')).toBe('GBP');
    expect(currencyForCountry('FR')).toBe('EUR');
  });

  it('detects a language from the browser, defaulting to English', () => {
    expect(detectLang(['fr-CA', 'en'])).toBe('fr');
    expect(detectLang(['de-DE', 'en-US'])).toBe('en');
    expect(detectLang(['de-DE'])).toBe('en');
    expect(detectLang(undefined)).toBe('en');
  });
});

describe('switchLocalePath', () => {
  it('re-prefixes market-neutral pages', () => {
    expect(switchLocalePath('/en', '', 'fr')).toBe('/fr');
    expect(switchLocalePath('/en/', '', 'fr')).toBe('/fr');
    expect(switchLocalePath('/fr/account/bookings', '', 'en')).toBe('/en/account/bookings');
  });

  it('keeps dates and filters but drops branch and price on the fleet page', () => {
    expect(
      switchLocalePath('/en/fleet', '?branch=london-kings-cross&from=2026-12-11T10:00&to=2026-12-15T10:00&category=suv&maxPrice=20000', 'fr'),
    ).toBe('/fr/fleet?from=2026-12-11T10%3A00&to=2026-12-15T10%3A00&category=suv');
  });

  it('sends a car page or booking step to the other market fleet', () => {
    expect(switchLocalePath('/en/fleet/range-rover-sport-lon', '?from=2026-12-11T10:00', 'fr')).toBe(
      '/fr/fleet?from=2026-12-11T10%3A00',
    );
    expect(switchLocalePath('/fr/book/bmw-x5/extras', '', 'en')).toBe('/en/fleet');
  });
});
