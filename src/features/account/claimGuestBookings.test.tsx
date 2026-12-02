/**
 * Guest bookings are claimed whenever a verified account signs in, including when the session
 * starts from an email link (sign-up confirmation with "Confirm email" on, password recovery),
 * not only after signing in with a password. Supabase is mocked: the claim RPC "moves" the
 * guest booking, and My bookings only sees it afterwards, like RLS would.
 *
 * The auth store is module state (one per page load), so each test uses its own user ids.
 */
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { signIn } from '@/lib/api/account';
import { useAuth } from '@/lib/auth';
import { MyBookingsPage } from './MyBookingsPage';

interface FakeUser {
  id: string;
  email: string;
  is_anonymous: boolean;
  email_confirmed_at: string | null;
}
type FakeSession = { user: FakeUser } | null;
type AuthCallback = (event: string, session: FakeSession) => void;

const fake = vi.hoisted(() => {
  const state = { claimed: false, emit: null as AuthCallback | null };
  const ok = (data: unknown) => ({ data, error: null });
  // A PostgREST-style builder: chainable, and awaiting it runs the query.
  const query = (rows: () => unknown) => {
    const q = {
      select: () => q,
      eq: () => q,
      not: () => q,
      order: () => q,
      maybeSingle: () => Promise.resolve(ok(null)),
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(ok(rows())).then(resolve, reject),
    };
    return q;
  };
  const guestBooking = {
    reference: 'GF-LON-24817',
    status: 'confirmed',
    period: '["2030-12-20 10:00:00+00","2030-12-24 10:00:00+00")',
    pickup_type: 'branch',
    delivery_address: null,
    total_price: 700_00,
    currency: 'GBP',
    refund_status: null,
    cars: { make: 'Range Rover', model: 'Sport', category: 'suv', slug: 'range-rover-sport-london' },
    branches: { name: "London King's Cross", timezone: 'Europe/London' },
  };
  const rpc = vi.fn(async (_fn: string) => {
    await new Promise((resolve) => setTimeout(resolve, 20)); // a network round trip
    state.claimed = true;
    return ok(1);
  });
  const client = {
    auth: {
      onAuthStateChange: (callback: AuthCallback) => {
        state.emit = callback;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      // Like supabase-js: SIGNED_IN reaches the listeners before the call returns.
      signInWithPassword: async ({ email }: { email: string }) => {
        const user: FakeUser = { id: `user-${email}`, email, is_anonymous: false, email_confirmed_at: '2026-11-01T10:00:00Z' };
        state.emit?.('SIGNED_IN', { user });
        return { data: { user, session: { user } }, error: null };
      },
    },
    rpc,
    from: (table: string) => query(() => (table === 'bookings' && state.claimed ? [guestBooking] : [])),
  };
  return { state, client, rpc };
});

vi.mock('@/lib/supabase', () => ({ supabase: fake.client, isDemoMode: false }));

const account = (id: string, confirmed = true): FakeUser => ({
  id,
  email: `${id}@example.com`,
  is_anonymous: false,
  email_confirmed_at: confirmed ? '2026-11-01T10:00:00Z' : null,
});
const guest: FakeUser = { id: 'anon', email: '', is_anonymous: true, email_confirmed_at: null };

function emit(event: string, user: FakeUser | null) {
  act(() => fake.state.emit!(event, user && { user }));
}

beforeEach(() => {
  fake.state.claimed = false;
  fake.rpc.mockClear();
});

describe('claiming guest bookings', () => {
  it('lists the guest booking when the confirmation link signs the customer in', async () => {
    render(
      <MemoryRouter initialEntries={['/en/account/bookings']}>
        <Routes>
          <Route path="/:lang/account/bookings" element={<MyBookingsPage />} />
        </Routes>
      </MemoryRouter>,
    );
    // The link lands with a session in the URL: supabase-js reports it, no password involved.
    emit('INITIAL_SESSION', account('ada'));

    expect(await screen.findByRole('link', { name: 'View booking GF-LON-24817' })).toBeInTheDocument();
    expect(fake.rpc).toHaveBeenCalledExactlyOnceWith('claim_guest_bookings');
  });

  it('claims once per verified account, never for guests or unverified emails, and again after signing out', async () => {
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(fake.state.emit).not.toBeNull());
    emit('SIGNED_OUT', null);
    expect(result.current.status).toBe('signedOut');

    emit('INITIAL_SESSION', guest);
    emit('SIGNED_IN', account('grace', false));
    expect(fake.rpc).not.toHaveBeenCalled();

    emit('SIGNED_IN', account('grace'));
    emit('TOKEN_REFRESHED', account('grace'));
    emit('SIGNED_IN', account('grace')); // supabase-js re-sends this when the tab regains focus
    expect(fake.rpc).toHaveBeenCalledTimes(1);

    // Signed out, booked again as a guest, signed back in: the new guest booking is claimed too.
    emit('SIGNED_OUT', null);
    emit('INITIAL_SESSION', guest);
    emit('SIGNED_IN', account('grace'));
    expect(fake.rpc).toHaveBeenCalledTimes(2);
  });

  it('signing in with a password waits for the claim, without claiming twice', async () => {
    renderHook(() => useAuth());
    await signIn('bob@example.com', 'correct horse battery');
    expect(fake.state.claimed).toBe(true);
    expect(fake.rpc).toHaveBeenCalledTimes(1);
  });
});
