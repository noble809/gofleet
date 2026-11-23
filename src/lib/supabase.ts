import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
// New projects: the publishable key (sb_publishable_…); older ones: the anon key.
const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Browser client (anon key only — RLS does the protecting).
 * Null when no project is configured: the site then runs in demo mode on
 * src/lib/demo-data.ts and booking is unavailable.
 *
 * TODO: type with generated Database types once the local stack runs:
 *   npx supabase gen types typescript --local > src/types/supabase.ts
 */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

export const isDemoMode = supabase === null;
