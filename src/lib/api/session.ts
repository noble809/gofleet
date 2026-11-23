import { supabase } from '../supabase';

/**
 * The current user's id, signing guests in anonymously if needed.
 * Guests need an identity so their licence uploads have an owner (storage RLS)
 * and so they can read their own booking afterwards.
 */
export async function ensureUserId(): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured');
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const { data: signedIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signedIn.user) throw error ?? new Error('Anonymous sign-in failed');
  return signedIn.user.id;
}
