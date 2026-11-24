import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANG, isLang } from '@/lib/locale';
import type { Lang } from '@/types/domain';
import enAccount from './locales/en/account.json';
import enAdmin from './locales/en/admin.json';
import enBooking from './locales/en/booking.json';
import enCar from './locales/en/car.json';
import enCommon from './locales/en/common.json';
import enFleet from './locales/en/fleet.json';
import enHome from './locales/en/home.json';
import frAccount from './locales/fr/account.json';
import frBooking from './locales/fr/booking.json';
import frCar from './locales/fr/car.json';
import frCommon from './locales/fr/common.json';
import frFleet from './locales/fr/fleet.json';
import frHome from './locales/fr/home.json';

export const resources = {
  en: { common: enCommon, home: enHome, fleet: enFleet, car: enCar, booking: enBooking, account: enAccount, admin: enAdmin },
  fr: { common: frCommon, home: frHome, fleet: frFleet, car: frCar, booking: frBooking, account: frAccount },
} as const;

export const defaultNS = 'common';

/** Namespaces that exist in English only (the admin area is EN-only, PROJECT.md §7). */
export const EN_ONLY_NAMESPACES = ['admin'] as const;

/** The language in the URL prefix (/en/…, /fr/…), used before the router renders. */
export function langFromPath(pathname: string): Lang {
  const first = pathname.split('/')[1];
  return isLang(first) ? first : DEFAULT_LANG;
}

void i18n.use(initReactI18next).init({
  resources,
  lng: typeof window === 'undefined' ? DEFAULT_LANG : langFromPath(window.location.pathname),
  fallbackLng: DEFAULT_LANG,
  supportedLngs: ['en', 'fr'],
  defaultNS,
  ns: ['common', 'home', 'fleet', 'car', 'booking', 'account', 'admin'],
  // Resources are bundled, so language changes are synchronous.
  initAsync: false,
  interpolation: { escapeValue: false }, // React escapes already
  returnNull: false,
});

export default i18n;
