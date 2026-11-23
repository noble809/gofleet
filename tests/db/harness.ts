/**
 * Boots a throwaway Postgres (PGlite, WASM) with Supabase stubs, every migration in
 * supabase/migrations (in order) and the generated seed — the same SQL a real
 * `supabase db reset` runs.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const root = join(import.meta.dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

export async function createTestDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(read('tests/db/supabase-stubs.sql'));
  const migrations = readdirSync(join(root, 'supabase/migrations'))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of migrations) {
    try {
      await db.exec(read(`supabase/migrations/${file}`));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error });
    }
  }
  await db.exec(read('supabase/seed.sql'));
  return db;
}

export type Claims =
  | { role: 'anon' }
  | { role: 'authenticated'; sub: string }
  | { role: 'service_role' };

/**
 * Run `fn` as an API role, like PostgREST does: `set local role` plus JWT claims.
 * The transaction always rolls back, so tests don't leak state into each other
 * unless they write as the superuser.
 */
export async function as<T>(db: PGlite, claims: Claims, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  let result: T;
  let failure: unknown;
  const rollback = new Error('rollback');
  try {
    await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
      await tx.exec(`set local role ${claims.role}`);
      try {
        result = await fn(tx);
      } catch (error) {
        failure = error;
      }
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  if (failure) throw failure;
  return result!;
}

export async function createUser(
  db: PGlite,
  opts: { email?: string; role?: 'customer' | 'staff' | 'admin'; anonymous?: boolean; confirmed?: boolean } = {},
): Promise<string> {
  const confirmed = opts.confirmed ?? Boolean(opts.email && !opts.anonymous);
  const { rows } = await db.query<{ id: string }>(
    `insert into auth.users (email, is_anonymous, email_confirmed_at) values ($1, $2, case when $3 then now() end) returning id`,
    [opts.email ?? null, opts.anonymous ?? false, confirmed],
  );
  const id = rows[0]!.id;
  if (opts.role && opts.role !== 'customer') {
    await db.query(`update public.profiles set role = $1 where id = $2`, [opts.role, id]);
  }
  return id;
}

/** A date `days` from now at 10:00 UTC, as ISO. */
export function daysFromNow(days: number, hourUtc = 10): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

export const SEED = {
  carRangeRoverLondon: '20000000-0000-4000-8000-000000000001',
  carTeslaLondon: '20000000-0000-4000-8000-000000000003',
  carRangeRoverParis: '20000000-0000-4000-8000-000000000008',
  extraFullGbp: '30000000-0000-4000-8000-000000000003',
  extraChildSeatGbp: '30000000-0000-4000-8000-000000000004',
  extraFullEur: '30000000-0000-4000-8000-000000000103',
} as const;
