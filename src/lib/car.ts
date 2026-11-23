import type { Car, Lang } from '@/types/domain';

export function carName(car: Pick<Car, 'make' | 'model'>): string {
  return `${car.make} ${car.model}`;
}

/** Content stored in both languages (description_en / description_fr). */
export function localized(lang: Lang, en: string, fr: string): string {
  return lang === 'fr' ? fr || en : en || fr;
}
