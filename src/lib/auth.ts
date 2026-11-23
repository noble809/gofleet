/**
 * Who's here: signed out, a guest (anonymous session, created when booking), or a
 * customer with an account. One subscription to Supabase Auth, shared by every component.
 */
import type { User } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'signedOut'; user: null }
  | { status: 'guest'; user: User }
  | { status: 'signedIn'; user: User };

let state: AuthState = supabase ? { status: 'loading', user: null } : { status: 'signedOut', user: null };
const listeners = new Set<() => void>();
let started = false;

function set(user: User | null) {
  state = !user
    ? { status: 'signedOut', user: null }
    : user.is_anonymous
      ? { status: 'guest', user }
      : { status: 'signedIn', user };
  listeners.forEach((l) => l());
}

function start() {
  if (started || !supabase) return;
  started = true;
  // onAuthStateChange fires INITIAL_SESSION first, then every change (incl. other tabs).
  supabase.auth.onAuthStateChange((_event, session) => set(session?.user ?? null));
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
