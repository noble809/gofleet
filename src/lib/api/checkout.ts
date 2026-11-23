import { FunctionsHttpError } from '@supabase/supabase-js';
import type { CheckoutErrorCode, CheckoutRequest, CheckoutResult } from '@/types/checkout';
import { supabase } from '../supabase';
import { ensureUserId } from './session';

export class CheckoutRequestError extends Error {
  readonly code: CheckoutErrorCode;
  readonly field?: string;
  constructor(code: CheckoutErrorCode, field?: string) {
    super(code);
    this.code = code;
    this.field = field;
  }
}

/**
 * Asks the create-checkout Edge Function to hold the car and open a payment.
 * Only the customer's choices are sent; the server prices the booking itself.
 */
export async function startCheckout(request: CheckoutRequest): Promise<CheckoutResult> {
  if (!supabase) throw new CheckoutRequestError('server_error');
  await ensureUserId(); // guests get an anonymous session, sent as the bearer token
  const { data, error } = await supabase.functions.invoke<CheckoutResult>('create-checkout', { body: request });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = (await error.context.json().catch(() => ({}))) as { error?: CheckoutErrorCode; field?: string };
      throw new CheckoutRequestError(body.error ?? 'server_error', body.field);
    }
    throw new CheckoutRequestError('server_error');
  }
  if (!data) throw new CheckoutRequestError('server_error');
  return data;
}
