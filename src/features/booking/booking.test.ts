import { describe, expect, it } from 'vitest';
import { demoExtrasFor } from '@/lib/api/demo';
import { addMonths, monthGrid, moveFocus, nextRange } from './calendar';
import {
  createDraft,
  draftReducer,
  firstIncompleteStep,
  quoteDraft,
  toCheckoutRequest,
  validateDates,
  validateDriverStep,
  type BookingDraft,
} from './draft';

const branch = { timezone: 'Europe/London', opensAt: '07:00', closesAt: '22:00' };
const now = new Date('2026-11-23T12:00:00Z');
const today = '2026-11-23';
const extrasGbp = await demoExtrasFor('GBP');
const car = { dailyPrice: 145_00, currency: 'GBP' as const };

function completeDraft(): BookingDraft {
  let d = createDraft('car-1', { from: '2026-12-11T10:00', to: '2026-12-15T10:00' });
  d = draftReducer(d, { type: 'contact', patch: { name: 'Ada Lovelace', email: 'ada@example.com' } });
  d = draftReducer(d, {
    type: 'driver',
    index: 0,
    patch: {
      fullName: 'Ada Lovelace',
      dateOfBirth: '1990-12-10',
      licenceNumber: 'LOVEL912100A99AB',
      licenceCountry: 'GB',
      licenceExpiry: '2031-01-01',
      heldThreeYears: true,
      front: { name: 'front.jpg', path: 'u/front.jpg' },
      back: { name: 'back.jpg', path: 'u/back.jpg' },
    },
  });
  return d;
}

describe('booking draft', () => {
  it('starts with Basic protection (never pre-selects a paid upgrade)', () => {
    expect(createDraft('car-1').protection).toBe('protection_basic');
  });

  it('adds a driver form for each additional driver', () => {
    let d = createDraft('car-1', { licenceCountry: 'GB' });
    d = draftReducer(d, { type: 'extra', code: 'additional_driver', quantity: 2 });
    expect(d.drivers).toHaveLength(3);
    expect(d.drivers[2]!.licenceCountry).toBe('GB');
    d = draftReducer(d, { type: 'extra', code: 'additional_driver', quantity: 0 });
    expect(d.drivers).toHaveLength(1);
    expect(d.extras).toEqual({});
  });

  it('prices the design sample at £700 for the summary', () => {
    let d = completeDraft();
    d = draftReducer(d, { type: 'protection', code: 'protection_full' });
    d = draftReducer(d, { type: 'extra', code: 'child_seat', quantity: 1 });
    expect(quoteDraft(d, car, extrasGbp, 25_00)?.total).toBe(700_00);
    d = draftReducer(d, { type: 'mode', mode: 'delivery' });
    expect(quoteDraft(d, car, extrasGbp, 25_00)?.total).toBe(725_00);
  });

  it('validates dates, opening hours and the delivery address', () => {
    const d = completeDraft();
    expect(validateDates(d, { now, branch })).toEqual({});
    expect(validateDates({ ...d, from: '', to: '' }, { now, branch })).toEqual({ dates: 'errors.chooseDates' });
    expect(validateDates({ ...d, to: '2026-12-10T10:00' }, { now, branch }).dates).toBe('errors.returnBeforePickup');
    expect(validateDates({ ...d, from: '2026-11-01T10:00' }, { now, branch }).dates).toBe('errors.pickupPast');
    expect(validateDates({ ...d, from: '2026-12-11T06:30' }, { now, branch })).toEqual({ pickupTime: 'errors.openingHours' });
    expect(Object.keys(validateDates({ ...d, mode: 'delivery' }, { now, branch }))).toEqual([
      'address.line',
      'address.postcode',
      'address.city',
    ]);
  });

  it('validates contact and every driver', () => {
    const d = completeDraft();
    expect(validateDriverStep(d, today)).toEqual({});
    const bad = draftReducer(draftReducer(d, { type: 'extra', code: 'additional_driver', quantity: 1 }), {
      type: 'driver',
      index: 0,
      patch: { licenceExpiry: '2026-12-12', heldThreeYears: false },
    });
    const errors = validateDriverStep({ ...bad, contact: { name: '', email: 'nope', phone: '' } }, today);
    expect(errors).toMatchObject({
      'contact.name': 'errors.required',
      'contact.email': 'errors.email',
      'drivers.0.licenceExpiry': 'errors.licenceExpiry',
      'drivers.0.heldThreeYears': 'errors.heldThreeYears',
      'drivers.1.fullName': 'errors.required',
      'drivers.1.front': 'errors.photo',
    });
  });

  it('knows the first step that still needs input', () => {
    const ctx = { now, branch, today };
    expect(firstIncompleteStep(createDraft('car-1'), ctx)).toBe('dates');
    expect(firstIncompleteStep({ ...completeDraft(), contact: { name: '', email: '', phone: '' } }, ctx)).toBe('driver');
    expect(firstIncompleteStep(completeDraft(), ctx)).toBe('checkout');
  });

  it('sends choices only — no prices — to the server', () => {
    const request = toCheckoutRequest(draftReducer(completeDraft(), { type: 'extra', code: 'child_seat', quantity: 1 }), 'en');
    expect(request).toMatchObject({
      carId: 'car-1',
      pickup: '2026-12-11T10:00',
      return: '2026-12-15T10:00',
      protection: null,
      extras: [{ code: 'child_seat', quantity: 1 }],
      contact: { name: 'Ada Lovelace', email: 'ada@example.com', phone: null },
    });
    expect(request.drivers[0]).toMatchObject({ isPrimary: true, licenceFrontPath: 'u/front.jpg' });
    expect(JSON.stringify(request)).not.toMatch(/price|total/i);
  });
});

describe('calendar', () => {
  it('lays out December 2026 starting on Monday', () => {
    const grid = monthGrid('2026-12');
    expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(grid.at(-1)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
  });

  it('picks pick-up, then return, then starts over', () => {
    expect(nextRange(null, null, '2026-12-11')).toEqual({ start: '2026-12-11', end: null });
    expect(nextRange('2026-12-11', null, '2026-12-15')).toEqual({ start: '2026-12-11', end: '2026-12-15' });
    expect(nextRange('2026-12-11', null, '2026-12-09')).toEqual({ start: '2026-12-09', end: null });
    expect(nextRange('2026-12-11', '2026-12-15', '2026-12-20')).toEqual({ start: '2026-12-20', end: null });
  });

  it('moves focus with the keyboard', () => {
    expect(moveFocus('2026-12-31', 'ArrowRight')).toBe('2027-01-01');
    expect(moveFocus('2026-12-11', 'ArrowUp')).toBe('2026-12-04');
    expect(moveFocus('2026-12-11', 'Home')).toBe('2026-12-07');
    expect(moveFocus('2026-12-11', 'End')).toBe('2026-12-13');
    expect(moveFocus('2026-01-31', 'PageDown')).toBe('2026-02-28');
    expect(moveFocus('2026-12-11', 'Tab')).toBeNull();
    expect(addMonths('2026-12', 1)).toBe('2027-01');
  });
});
