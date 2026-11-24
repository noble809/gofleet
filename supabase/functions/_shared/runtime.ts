/**
 * Deno-only helpers for the Edge Function entry points (env, clients, HTTP).
 * Kept apart from the pure modules so those stay testable in Node.
 */
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@23';

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

/** Server key: new-style SUPABASE_SECRET_KEYS (JSON), else the legacy service_role key. */
function serviceKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    try {
      const key = JSON.parse(keys).default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // fall through
    }
  }
  return Deno.env.get('SUPABASE_SECRET_KEY') ?? env('SUPABASE_SERVICE_ROLE_KEY');
}

/** Service-role client: bypasses RLS, so use it only for checked, server-side work. */
export function adminClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Stripe in TEST MODE ONLY (CLAUDE.md): refuse to start with a live key. */
export function stripeClient(): Stripe {
  const key = env('STRIPE_SECRET_KEY');
  if (!/^(sk|rk)_test_/.test(key)) throw new Error('GoFleet only runs Stripe in test mode: use a sk_test_ key.');
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}

/**
 * Cancel a PaymentIntent and return its status afterwards. One that can't be cancelled any
 * more (already cancelled, paid or processing) is not an error: its status is returned.
 */
export async function cancelPaymentIntent(
  stripe: Stripe,
  id: string,
  reason: 'abandoned' | 'requested_by_customer',
): Promise<string> {
  try {
    return (await stripe.paymentIntents.cancel(id, { cancellation_reason: reason })).status;
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'payment_intent_unexpected_state') {
      return (await stripe.paymentIntents.retrieve(id)).status;
    }
    throw error;
  }
}

export const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
