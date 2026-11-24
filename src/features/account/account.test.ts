import { AuthApiError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { AccountError, accountErrorCode, splitBookings, type MyBooking } from '@/lib/api/account';
import { safeNext, validateNewPassword, validateSignIn, validateSignUp } from './validation';

describe('account validation', () => {
  it('checks sign-up fields', () => {
    expect(validateSignUp({ name: 'Ada', email: 'ada@example.com', password: 'correct horse' })).toEqual({});
    expect(validateSignUp({ name: ' ', email: 'nope', password: 'short' })).toEqual({
      name: 'errors.required',
      email: 'errors.email',
      password: 'errors.passwordLength',
    });
  });

  it('checks sign-in and new passwords', () => {
    expect(validateSignIn({ email: 'ada@example.com', password: '' })).toEqual({ password: 'errors.required' });
    expect(validateNewPassword('longenough', 'different')).toEqual({ confirm: 'errors.passwordMatch' });
    expect(validateNewPassword('longenough', 'longenough')).toEqual({});
  });

  it('only redirects within the site after signing in', () => {
    expect(safeNext('/en/book/bmw-x5-heathrow/driver', '/en')).toBe('/en/book/bmw-x5-heathrow/driver');
    expect(safeNext('https://evil.example', '/en')).toBe('/en');
    expect(safeNext('//evil.example', '/en')).toBe('/en');
    expect(safeNext('/\\evil.example', '/en')).toBe('/en');
    expect(safeNext(null, '/fr/account/bookings')).toBe('/fr/account/bookings');
  });
});

describe('account errors', () => {
  it('maps Supabase Auth error codes to messages', () => {
    const err = (code: string) => new AuthApiError('x', 400, code);
    expect(accountErrorCode(err('invalid_credentials'))).toBe('invalidCredentials');
    expect(accountErrorCode(err('user_already_exists'))).toBe('emailTaken');
    expect(accountErrorCode(err('weak_password'))).toBe('weakPassword');
    expect(accountErrorCode(err('over_email_send_rate_limit'))).toBe('rateLimited');
    expect(accountErrorCode(new AccountError('demo'))).toBe('demo');
    expect(accountErrorCode(new Error('network'))).toBe('generic');
  });
});

describe('splitBookings', () => {
  const b = (reference: string, status: MyBooking['status'], from: string, to: string): MyBooking => ({
    reference,
    status,
    pickupAt: new Date(from),
    returnAt: new Date(to),
    pickupType: 'branch',
    deliveryAddress: null,
    total: 100_00,
    currency: 'GBP',
    car: { make: 'BMW', model: 'X5', category: 'suv', slug: 'bmw-x5-heathrow' },
    branch: { name: 'London Heathrow', timezone: 'Europe/London' },
    refundStatus: null,
  });
  const now = new Date('2026-12-01T12:00:00Z');

  it('puts active future bookings first, soonest first; the rest are past', () => {
    const { upcoming, past } = splitBookings(
      [
        b('LATER', 'confirmed', '2026-12-20T10:00Z', '2026-12-22T10:00Z'),
        b('SOON', 'confirmed', '2026-12-05T10:00Z', '2026-12-06T10:00Z'),
        b('ON-RENT', 'picked_up', '2026-11-30T10:00Z', '2026-12-03T10:00Z'),
        b('DONE', 'returned', '2026-11-01T10:00Z', '2026-11-03T10:00Z'),
        b('CANCELLED', 'cancelled', '2026-12-10T10:00Z', '2026-12-11T10:00Z'),
      ],
      now,
    );
    expect(upcoming.map((x) => x.reference)).toEqual(['ON-RENT', 'SOON', 'LATER']);
    expect(past.map((x) => x.reference)).toEqual(['CANCELLED', 'DONE']);
  });
});
