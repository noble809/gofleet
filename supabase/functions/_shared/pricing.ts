// GENERATED from src/lib/pricing.ts by scripts/sync-shared.ts — edit the source, then run `npm run shared:sync`.
/**
 * Booking price calculation — pure, no I/O, no imports beyond types and dates.
 *
 * PROJECT.md §6: total = daily price × days + extras + delivery fee.
 * The browser uses this to show a running total; the create-checkout Edge
 * Function runs the same code on prices it loads itself. A total sent by the
 * client is never trusted.
 */
import type { Currency, ExtraPricing } from './domain.ts';
import { wallDaysBetween } from './dates.ts';

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PricingError';
  }
}

export interface PriceableExtra {
  code: string;
  /** Unit price in minor units. */
  price: number;
  pricing: ExtraPricing;
  currency: Currency;
  maxQuantity?: number;
}

export interface QuoteInput {
  currency: Currency;
  /** Car daily price in minor units. */
  dailyPrice: number;
  days: number;
  /** One protection level (Basic is a 0-priced protection). */
  protection?: PriceableExtra | null;
  extras?: ReadonlyArray<{ extra: PriceableExtra; quantity: number }>;
  /** Delivery fee in minor units, 0 or omitted when collecting at a branch. */
  deliveryFee?: number;
}

export type QuoteLineKind = 'rental' | 'protection' | 'extra' | 'delivery';

export interface QuoteLine {
  kind: QuoteLineKind;
  /** Car rental line uses "rental"; delivery uses "delivery"; extras their code. */
  code: string;
  quantity: number;
  unitPrice: number;
  /** Days charged for per-day lines, null for one-off lines. */
  days: number | null;
  total: number;
}

export interface Quote {
  currency: Currency;
  days: number;
  lines: QuoteLine[];
  total: number;
}

/** Days charged between pick-up and return wall times at the branch (rounded up, min 1). */
export function rentalDays(pickupWall: string, returnWall: string): number {
  const days = wallDaysBetween(pickupWall, returnWall);
  if (days < 1) throw new PricingError('Return must be after pick-up');
  return days;
}

function assertMinor(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new PricingError(`${label} must be a non-negative integer (minor units)`);
  }
}

function extraLine(
  kind: 'protection' | 'extra',
  extra: PriceableExtra,
  quantity: number,
  days: number,
  currency: Currency,
): QuoteLine {
  if (extra.currency !== currency) {
    throw new PricingError(`Extra ${extra.code} is priced in ${extra.currency}, booking is ${currency}`);
  }
  assertMinor(extra.price, `Price of ${extra.code}`);
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new PricingError(`Quantity of ${extra.code} must be a non-negative integer`);
  }
  if (extra.maxQuantity !== undefined && quantity > extra.maxQuantity) {
    throw new PricingError(`At most ${extra.maxQuantity} × ${extra.code}`);
  }
  const perDay = extra.pricing === 'per_day';
  return {
    kind,
    code: extra.code,
    quantity,
    unitPrice: extra.price,
    days: perDay ? days : null,
    total: extra.price * quantity * (perDay ? days : 1),
  };
}

export function quote(input: QuoteInput): Quote {
  const { currency, dailyPrice, days } = input;
  if (!Number.isInteger(days) || days < 1) throw new PricingError('Days must be a whole number ≥ 1');
  assertMinor(dailyPrice, 'Daily price');
  if (dailyPrice === 0) throw new PricingError('Daily price must be above zero');

  const lines: QuoteLine[] = [
    { kind: 'rental', code: 'rental', quantity: 1, unitPrice: dailyPrice, days, total: dailyPrice * days },
  ];

  if (input.protection) {
    lines.push(extraLine('protection', input.protection, 1, days, currency));
  }

  const seen = new Set<string>();
  for (const { extra, quantity } of input.extras ?? []) {
    if (seen.has(extra.code)) throw new PricingError(`Duplicate extra ${extra.code}`);
    seen.add(extra.code);
    if (quantity === 0) continue;
    lines.push(extraLine('extra', extra, quantity, days, currency));
  }

  const deliveryFee = input.deliveryFee ?? 0;
  assertMinor(deliveryFee, 'Delivery fee');
  if (deliveryFee > 0) {
    lines.push({ kind: 'delivery', code: 'delivery', quantity: 1, unitPrice: deliveryFee, days: null, total: deliveryFee });
  }

  const total = lines.reduce((sum, line) => sum + line.total, 0);
  if (!Number.isSafeInteger(total)) throw new PricingError('Total out of range');
  return { currency, days, lines, total };
}
