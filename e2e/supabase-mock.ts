/**
 * A fake Supabase HTTP API for Playwright (page.route), so account flows run through the
 * real supabase-js client without a backend. Only what the account pages and the admin
 * access guard use is modelled.
 */
import type { Page } from '@playwright/test';
import { MOCK_SUPABASE_URL } from '../playwright.config';

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const fakeJwt = (payload: Record<string, unknown>) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.signature`;

export const USER = {
  id: '9a0e4b2c-1111-4c3b-8d2e-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'ada@example.com',
  email_confirmed_at: '2026-11-01T10:00:00Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { full_name: 'Ada Lovelace' },
  identities: [],
  is_anonymous: false,
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: fakeJwt({ sub: USER.id, email: USER.email, role: 'authenticated', aud: 'authenticated', exp, is_anonymous: false }),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    refresh_token: 'refresh-token',
    user: USER,
  };
}

const future = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(10, 0, 0, 0);
  return d.toISOString().replace('T', ' ').replace('.000Z', '+00');
};

export const BOOKINGS = [
  {
    reference: 'GF-LON-24817',
    status: 'confirmed',
    period: `["${future(20)}","${future(24)}")`,
    pickup_type: 'branch',
    delivery_address: null,
    total_price: 700_00,
    currency: 'GBP',
    cars: { make: 'Range Rover', model: 'Sport', category: 'suv', slug: 'range-rover-sport-london' },
    branches: { name: "London King's Cross", timezone: 'Europe/London' },
  },
  {
    // Cancelled by staff, refunded in full (open question #6).
    reference: 'GF-MAN-30303',
    status: 'cancelled',
    period: `["${future(30)}","${future(32)}")`,
    pickup_type: 'branch',
    delivery_address: null,
    total_price: 330_00,
    currency: 'GBP',
    locale: 'en',
    contact_email: 'ada@example.com',
    refund_status: 'refunded',
    refunded_at: '2026-11-20T09:30:00Z',
    cars: { make: 'Porsche', model: 'Taycan', category: 'electric', slug: 'porsche-taycan-manchester' },
    branches: { name: 'Manchester Piccadilly', timezone: 'Europe/London' },
  },
  {
    reference: 'GF-LHR-10001',
    status: 'returned',
    period: `["${future(-40)}","${future(-37)}")`,
    pickup_type: 'branch',
    delivery_address: null,
    total_price: 405_00,
    currency: 'GBP',
    cars: { make: 'BMW', model: 'X5', category: 'suv', slug: 'bmw-x5-heathrow' },
    branches: { name: 'London Heathrow', timezone: 'Europe/London' },
  },
];

export interface MockOptions {
  /** Sign-in answers with invalid_credentials. */
  wrongPassword?: boolean;
  /** Sign-up answers: an existing email, or a confirmation email (no session). */
  signUp?: 'taken' | 'needsConfirmation';
  /** profiles.role of the signed-in user (default customer). Staff and admins get empty admin data. */
  role?: 'customer' | 'staff' | 'admin';
}

/** Installs the fake API; returns the list of calls ("METHOD /path") for assertions. */
export async function mockSupabase(page: Page, options: MockOptions = {}): Promise<string[]> {
  const calls: string[] = [];
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'x-supabase-api-version',
    'x-supabase-api-version': '2024-01-01',
  };
  const json = (status: number, body: unknown) => ({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });

  await page.route(`${MOCK_SUPABASE_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
    calls.push(`${method} ${url.pathname}`);

    switch (url.pathname) {
      case '/auth/v1/token':
        if (options.wrongPassword) {
          return route.fulfill(json(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }));
        }
        return route.fulfill(json(200, session()));
      case '/auth/v1/signup':
        if (options.signUp === 'taken') {
          return route.fulfill(json(422, { code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' }));
        }
        return route.fulfill(json(200, { ...USER, email_confirmed_at: null, confirmation_sent_at: new Date().toISOString() }));
      case '/auth/v1/logout':
        return route.fulfill({ status: 204, headers: cors });
      case '/auth/v1/user':
        return route.fulfill(json(200, USER));
      case '/rest/v1/rpc/claim_guest_bookings':
        return route.fulfill(json(200, 1));
      case '/rest/v1/profiles':
        if (method === 'PATCH') return route.fulfill({ status: 204, headers: cors });
        return route.fulfill(
          json(200, [{ full_name: 'Ada Lovelace', phone: '+44 20 7946 0000', preferred_locale: 'en', role: options.role ?? 'customer' }]),
        );
      case '/rest/v1/bookings': {
        // BOOKINGS is shaped for My bookings; the admin reads other columns, so it gets none.
        if (options.role && options.role !== 'customer') return route.fulfill(json(200, []));
        // One booking by reference (the booking page), like PostgREST's reference=eq.X.
        const ref = url.searchParams.get('reference')?.replace(/^eq\./, '');
        return route.fulfill(json(200, ref ? BOOKINGS.filter((b) => b.reference === ref) : BOOKINGS));
      }
      default:
        // Catalogue reads on other pages: an empty list is enough here.
        return route.fulfill(json(method === 'GET' ? 200 : 404, method === 'GET' ? [] : {}));
    }
  });
  return calls;
}
