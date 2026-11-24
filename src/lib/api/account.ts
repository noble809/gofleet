/**
 * Accounts: sign up / in / out, password reset, profile, "My bookings".
 * After signing in (or up with an immediate session), guest bookings made with the same
 * verified email are claimed into the account by claim_guest_bookings() in the database.
 */
import { isAuthError } from '@supabase/supabase-js';
import type { BookingStatus, CarCategory, Currency, Lang, PickupType, RefundStatus } from '@/types/domain';
import { supabase } from '../supabase';
import { parseRange } from './bookings';

export type AccountErrorCode =
  | 'demo'
  | 'invalidCredentials'
  | 'emailTaken'
  | 'weakPassword'
  | 'emailNotConfirmed'
  | 'rateLimited'
  | 'generic';

export class AccountError extends Error {
  readonly code: AccountErrorCode;
  constructor(code: AccountErrorCode) {
    super(code);
    this.code = code;
  }
}

/** Supabase Auth error → a message key we can translate. */
export function accountErrorCode(error: unknown): AccountErrorCode {
  if (error instanceof AccountError) return error.code;
  const code = isAuthError(error) ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials':
      return 'invalidCredentials';
    case 'user_already_exists':
    case 'email_exists':
      return 'emailTaken';
    case 'weak_password':
      return 'weakPassword';
    case 'email_not_confirmed':
      return 'emailNotConfirmed';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'rateLimited';
    default:
      return 'generic';
  }
}

function client() {
  if (!supabase) throw new AccountError('demo');
  return supabase;
}

const site = () => window.location.origin;

async function claimGuestBookings(): Promise<void> {
  // Best effort: a failure here must not block signing in.
  const { error } = await client().rpc('claim_guest_bookings');
  if (error) console.error('claim_guest_bookings failed', error);
}

export async function signUp(input: { name: string; email: string; password: string; lang: Lang }): Promise<{
  needsConfirmation: boolean;
}> {
  const { data, error } = await client().auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.name, locale: input.lang },
      emailRedirectTo: `${site()}/${input.lang}/account/bookings`,
    },
  });
  if (error) throw error;
  // With email confirmation on, there's no session until the link is clicked.
  if (data.session) await claimGuestBookings();
  return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email, password });
  if (error) throw error;
  await claimGuestBookings();
}

export async function signOut(): Promise<void> {
  await client().auth.signOut();
}

export async function requestPasswordReset(email: string, lang: Lang): Promise<void> {
  const { error } = await client().auth.resetPasswordForEmail(email, {
    redirectTo: `${site()}/${lang}/account/update-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
export interface Profile {
  fullName: string;
  phone: string;
  preferredLocale: Lang;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await client()
    .from('profiles')
    .select('full_name, phone, preferred_locale')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { fullName: data.full_name ?? '', phone: data.phone ?? '', preferredLocale: data.preferred_locale === 'fr' ? 'fr' : 'en' };
}

export async function updateProfile(userId: string, profile: Profile): Promise<void> {
  const { error } = await client()
    .from('profiles')
    .update({ full_name: profile.fullName.trim() || null, phone: profile.phone.trim() || null, preferred_locale: profile.preferredLocale })
    .eq('id', userId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// My bookings (RLS: only the user's own rows come back)
// ---------------------------------------------------------------------------
export interface MyBooking {
  reference: string;
  status: BookingStatus;
  pickupAt: Date;
  returnAt: Date;
  pickupType: PickupType;
  deliveryAddress: string | null;
  total: number;
  currency: Currency;
  car: { make: string; model: string; category: CarCategory; slug: string };
  branch: { name: string; timezone: string };
  refundStatus: RefundStatus | null;
}

interface Row {
  reference: string;
  status: BookingStatus;
  period: string;
  pickup_type: PickupType;
  delivery_address: string | null;
  total_price: number;
  currency: Currency;
  refund_status: RefundStatus | null;
  cars: { make: string; model: string; category: CarCategory; slug: string };
  branches: { name: string; timezone: string };
}

export async function fetchMyBookings(): Promise<MyBooking[]> {
  const { data, error } = await client()
    .from('bookings')
    .select(
      'reference, status, period, pickup_type, delivery_address, total_price, currency, refund_status, cars(make, model, category, slug), branches(name, timezone)',
    )
    // Real bookings only: holds that were never paid (expired, replaced, abandoned) aren't bookings.
    .not('paid_at', 'is', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as Row[]).map((r) => {
    const { from, to } = parseRange(r.period);
    return {
      reference: r.reference,
      status: r.status,
      pickupAt: from,
      returnAt: to,
      pickupType: r.pickup_type,
      deliveryAddress: r.delivery_address,
      total: r.total_price,
      currency: r.currency,
      car: r.cars,
      branch: r.branches,
      refundStatus: r.refund_status,
    };
  });
}

/** Upcoming = not yet returned or cancelled, and not over; soonest first. Past = the rest, latest first. */
export function splitBookings(bookings: readonly MyBooking[], now: Date): { upcoming: MyBooking[]; past: MyBooking[] } {
  const active = (b: MyBooking) => b.status !== 'returned' && b.status !== 'cancelled' && b.returnAt.getTime() > now.getTime();
  return {
    upcoming: bookings.filter(active).sort((a, b) => a.pickupAt.getTime() - b.pickupAt.getTime()),
    past: bookings.filter((b) => !active(b)).sort((a, b) => b.pickupAt.getTime() - a.pickupAt.getTime()),
  };
}

