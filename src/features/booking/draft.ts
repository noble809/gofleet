/**
 * The booking in progress: what the customer has chosen across the four steps.
 * Kept in sessionStorage (per car) so a reload doesn't lose it. Contains no prices:
 * the summary prices it with lib/pricing.ts; the server prices it again at checkout.
 */
import { isWallTime, wallClock, wallTimeToUtc } from '@/lib/dates';
import { quote, rentalDays, type Quote } from '@/lib/pricing';
import type { CheckoutRequest, CheckoutResult } from '@/types/checkout';
import type { Branch, CarListing, Extra, Lang, PickupType } from '@/types/domain';

export const STEPS = ['dates', 'extras', 'driver', 'checkout'] as const;
export type StepKey = (typeof STEPS)[number];

export const BASIC_PROTECTION = 'protection_basic';
export const ADDITIONAL_DRIVER = 'additional_driver';

export interface UploadedFile {
  name: string;
  /** Storage path in the private bucket; null in demo mode (nothing uploaded). */
  path: string | null;
}

export interface DriverDraft {
  fullName: string;
  dateOfBirth: string;
  licenceNumber: string;
  licenceCountry: string;
  licenceIssuedOn: string;
  licenceExpiry: string;
  heldThreeYears: boolean;
  front: UploadedFile | null;
  back: UploadedFile | null;
}

export interface AddressDraft {
  line: string;
  postcode: string;
  city: string;
}

export interface HeldCheckout extends CheckoutResult {
  /** The request this payment was opened for; a changed draft needs a new one. */
  fingerprint: string;
}

export interface BookingDraft {
  v: 1;
  carId: string;
  mode: PickupType;
  address: AddressDraft;
  /** Wall-clock times at the branch, "YYYY-MM-DDTHH:MM" ('' until chosen). */
  from: string;
  to: string;
  protection: string;
  extras: Record<string, number>;
  contact: { name: string; email: string; phone: string };
  drivers: DriverDraft[];
  checkout: HeldCheckout | null;
}

export const emptyDriver = (licenceCountry = ''): DriverDraft => ({
  fullName: '',
  dateOfBirth: '',
  licenceNumber: '',
  licenceCountry,
  licenceIssuedOn: '',
  licenceExpiry: '',
  heldThreeYears: false,
  front: null,
  back: null,
});

export function createDraft(
  carId: string,
  init: { mode?: PickupType; from?: string; to?: string; licenceCountry?: string } = {},
): BookingDraft {
  return {
    v: 1,
    carId,
    mode: init.mode ?? 'branch',
    address: { line: '', postcode: '', city: '' },
    from: init.from ?? '',
    to: init.to ?? '',
    // Basic is included; upgrading is the customer's choice, never pre-selected.
    protection: BASIC_PROTECTION,
    extras: {},
    contact: { name: '', email: '', phone: '' },
    drivers: [emptyDriver(init.licenceCountry)],
    checkout: null,
  };
}

export type DraftAction =
  | { type: 'dates'; from: string; to: string }
  | { type: 'mode'; mode: PickupType }
  | { type: 'address'; patch: Partial<AddressDraft> }
  | { type: 'protection'; code: string }
  | { type: 'extra'; code: string; quantity: number }
  | { type: 'contact'; patch: Partial<BookingDraft['contact']> }
  | { type: 'driver'; index: number; patch: Partial<DriverDraft> }
  | { type: 'checkout'; checkout: HeldCheckout | null };

export function draftReducer(draft: BookingDraft, action: DraftAction): BookingDraft {
  switch (action.type) {
    case 'dates':
      return { ...draft, from: action.from, to: action.to };
    case 'mode':
      return { ...draft, mode: action.mode };
    case 'address':
      return { ...draft, address: { ...draft.address, ...action.patch } };
    case 'protection':
      return { ...draft, protection: action.code };
    case 'extra': {
      const extras = { ...draft.extras, [action.code]: Math.max(0, action.quantity) };
      if (extras[action.code] === 0) delete extras[action.code];
      // Every driver gives licence details: keep one driver form per additional driver.
      const needed = 1 + (extras[ADDITIONAL_DRIVER] ?? 0);
      const drivers = draft.drivers.slice(0, needed);
      while (drivers.length < needed) drivers.push(emptyDriver(draft.drivers[0]?.licenceCountry));
      return { ...draft, extras, drivers };
    }
    case 'contact':
      return { ...draft, contact: { ...draft.contact, ...action.patch } };
    case 'driver':
      return {
        ...draft,
        drivers: draft.drivers.map((d, i) => (i === action.index ? { ...d, ...action.patch } : d)),
      };
    case 'checkout':
      return { ...draft, checkout: action.checkout };
  }
}

// ---------------------------------------------------------------------------
// Validation. Errors are translation keys in the "booking" namespace.
// ---------------------------------------------------------------------------
export type FieldErrors = Record<string, string>;

/** DOM id for a field key, so validation can move focus to the first error. */
export const fieldId = (key: string) => `booking-${key.replace(/\./g, '-')}`;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface DatesContext {
  now: Date;
  branch: Pick<Branch, 'timezone' | 'opensAt' | 'closesAt'>;
}

export function validateDates(draft: BookingDraft, { now, branch }: DatesContext): FieldErrors {
  const errors: FieldErrors = {};
  if (!isWallTime(draft.from) || !isWallTime(draft.to)) {
    errors.dates = 'errors.chooseDates';
  } else if (draft.to <= draft.from) {
    errors.dates = 'errors.returnBeforePickup';
  } else if (wallTimeToUtc(draft.from, branch.timezone).getTime() <= now.getTime()) {
    errors.dates = 'errors.pickupPast';
  } else {
    for (const [key, wall] of [['pickupTime', draft.from], ['returnTime', draft.to]] as const) {
      const clock = wallClock(wall);
      if (clock < branch.opensAt || clock > branch.closesAt) errors[key] = 'errors.openingHours';
    }
  }
  if (draft.mode === 'delivery') {
    if (draft.address.line.trim().length < 5) errors['address.line'] = 'errors.required';
    if (!draft.address.postcode.trim()) errors['address.postcode'] = 'errors.required';
    if (!draft.address.city.trim()) errors['address.city'] = 'errors.required';
  }
  return errors;
}

export function validateDriverStep(draft: BookingDraft, today: string): FieldErrors {
  const errors: FieldErrors = {};
  const { contact } = draft;
  if (!contact.name.trim()) errors['contact.name'] = 'errors.required';
  if (!EMAIL.test(contact.email.trim())) errors['contact.email'] = 'errors.email';

  const returnDate = draft.to.slice(0, 10);
  draft.drivers.forEach((d, i) => {
    const f = (name: string) => `drivers.${i}.${name}`;
    if (!d.fullName.trim()) errors[f('fullName')] = 'errors.required';
    // TODO(open-question #7): no minimum age yet — only a real date in the past.
    if (!ISO_DATE.test(d.dateOfBirth) || d.dateOfBirth >= today || d.dateOfBirth < '1900-01-01') {
      errors[f('dateOfBirth')] = 'errors.dateOfBirth';
    }
    if (d.licenceNumber.trim().length < 3) errors[f('licenceNumber')] = 'errors.required';
    if (!/^[A-Z]{2}$/.test(d.licenceCountry)) errors[f('licenceCountry')] = 'errors.required';
    if (d.licenceIssuedOn && (!ISO_DATE.test(d.licenceIssuedOn) || d.licenceIssuedOn >= today)) {
      errors[f('licenceIssuedOn')] = 'errors.issuedOn';
    }
    if (!ISO_DATE.test(d.licenceExpiry)) errors[f('licenceExpiry')] = 'errors.required';
    else if (d.licenceExpiry < returnDate) errors[f('licenceExpiry')] = 'errors.licenceExpiry';
    if (!d.front) errors[f('front')] = 'errors.photo';
    if (!d.back) errors[f('back')] = 'errors.photo';
    if (!d.heldThreeYears) errors[f('heldThreeYears')] = 'errors.heldThreeYears';
  });
  return errors;
}

/** The first step that still needs input — later steps redirect there. */
export function firstIncompleteStep(draft: BookingDraft, ctx: DatesContext & { today: string }): StepKey {
  if (Object.keys(validateDates(draft, ctx)).length > 0) return 'dates';
  if (Object.keys(validateDriverStep(draft, ctx.today)).length > 0) return 'driver';
  return 'checkout';
}

// ---------------------------------------------------------------------------
// Pricing (display only) and the checkout request
// ---------------------------------------------------------------------------
export function datesAreValid(draft: BookingDraft): boolean {
  return isWallTime(draft.from) && isWallTime(draft.to) && draft.to > draft.from;
}

export function quoteDraft(
  draft: BookingDraft,
  car: Pick<CarListing, 'dailyPrice' | 'currency'>,
  extras: readonly Extra[],
  deliveryFee: number,
): Quote | null {
  if (!datesAreValid(draft)) return null;
  const byCode = new Map(extras.map((e) => [e.code, e]));
  const protection = byCode.get(draft.protection);
  return quote({
    currency: car.currency,
    dailyPrice: car.dailyPrice,
    days: rentalDays(draft.from, draft.to),
    protection: protection?.kind === 'protection' ? protection : null,
    extras: Object.entries(draft.extras)
      .map(([code, quantity]) => ({ extra: byCode.get(code), quantity }))
      .filter((e): e is { extra: Extra; quantity: number } => e.extra?.kind === 'addon' && e.quantity > 0),
    deliveryFee: draft.mode === 'delivery' ? deliveryFee : 0,
  });
}

export function deliveryAddressText(address: AddressDraft): string {
  return [address.line, address.postcode, address.city].map((s) => s.trim()).filter(Boolean).join(', ');
}

export function toCheckoutRequest(draft: BookingDraft, lang: Lang): CheckoutRequest {
  return {
    carId: draft.carId,
    pickupType: draft.mode,
    deliveryAddress: draft.mode === 'delivery' ? deliveryAddressText(draft.address) : null,
    pickup: draft.from,
    return: draft.to,
    locale: lang,
    protection: draft.protection === BASIC_PROTECTION ? null : draft.protection,
    extras: Object.entries(draft.extras).map(([code, quantity]) => ({ code, quantity })),
    contact: {
      name: draft.contact.name.trim(),
      email: draft.contact.email.trim(),
      phone: draft.contact.phone.trim() || null,
    },
    drivers: draft.drivers.map((d, i) => ({
      isPrimary: i === 0,
      fullName: d.fullName.trim(),
      dateOfBirth: d.dateOfBirth,
      licenceNumber: d.licenceNumber.trim(),
      licenceCountry: d.licenceCountry,
      licenceIssuedOn: d.licenceIssuedOn || null,
      licenceExpiry: d.licenceExpiry,
      heldThreeYears: d.heldThreeYears,
      licenceFrontPath: d.front?.path ?? '',
      licenceBackPath: d.back?.path ?? '',
    })),
  };
}

export const fingerprint = (request: CheckoutRequest) => JSON.stringify(request);

// ---------------------------------------------------------------------------
// Persistence (sessionStorage; may be unavailable)
// ---------------------------------------------------------------------------
const key = (carId: string) => `gofleet-booking:${carId}`;

export function loadDraft(carId: string): BookingDraft | null {
  try {
    const raw = sessionStorage.getItem(key(carId));
    const parsed = raw ? (JSON.parse(raw) as BookingDraft) : null;
    return parsed?.v === 1 && parsed.carId === carId ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: BookingDraft): void {
  try {
    sessionStorage.setItem(key(draft.carId), JSON.stringify(draft));
  } catch {
    // Private mode / storage full: the booking still works for this page view.
  }
}

export function clearDraft(carId: string): void {
  try {
    sessionStorage.removeItem(key(carId));
  } catch {
    // ignore
  }
}

/**
 * True when this draft already holds the car for exactly these dates (the customer
 * came back from the payment step). Their own hold mustn't read as "unavailable".
 */
export function ownHoldCovers(draft: BookingDraft, nowMs: number): boolean {
  const held = draft.checkout;
  if (!held || new Date(held.holdExpiresAt).getTime() <= nowMs) return false;
  try {
    const request = JSON.parse(held.fingerprint) as Pick<CheckoutRequest, 'carId' | 'pickup' | 'return'>;
    return request.carId === draft.carId && request.pickup === draft.from && request.return === draft.to;
  } catch {
    return false;
  }
}
