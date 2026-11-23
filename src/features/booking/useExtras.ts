import { fetchExtras } from '@/lib/api/catalog';
import { useAsync } from '@/lib/useAsync';
import type { Currency } from '@/types/domain';

/** Protection levels and add-ons priced in one currency. */
export function useExtras(currency: Currency) {
  return useAsync(`extras:${currency}`, () => fetchExtras(currency));
}
