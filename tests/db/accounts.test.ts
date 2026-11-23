// @vitest-environment node
/** Guests become customers: claiming guest bookings, and editing your own profile. */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { as, createTestDb, createUser, SEED } from './harness';

const YEAR = new Date().getUTCFullYear() + 2;
let db: PGlite;

/** Insert a paid booking directly (as the superuser) for a given owner and contact email. */
async function booking(owner: string | null, email: string, day: number) {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.bookings (reference, car_id, branch_id, user_id, contact_name, contact_email, period,
       status, paid_at, days, daily_price, total_price, currency)
     select 'GF-LON-' || lpad(($4)::text, 5, '0'), c.id, c.branch_id, $1, 'Ada', $2,
       tstzrange($3::timestamptz, $3::timestamptz + interval '1 day', '[)'), 'confirmed', now(), 1, 14500, 14500, 'GBP'
     from public.cars c where c.id = $5 returning id`,
    [owner, email, `${YEAR}-02-${String(day).padStart(2, '0')}T10:00:00Z`, day, SEED.carRangeRoverLondon],
  );
  return rows[0]!.id;
}

async function owner(id: string) {
  return (await db.query<{ user_id: string | null }>(`select user_id from public.bookings where id = $1`, [id])).rows[0]!.user_id;
}

const claim = (sub: string) =>
  as(db, { role: 'authenticated', sub }, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(`select public.claim_guest_bookings() as n`);
    // `as` rolls back; re-run for real below when we need the effect to persist.
    return rows[0]!.n;
  });

async function claimForReal(sub: string) {
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ role: 'authenticated', sub })]);
  await db.exec(`set role authenticated`);
  try {
    return (await db.query<{ n: number }>(`select public.claim_guest_bookings() as n`)).rows[0]!.n;
  } finally {
    await db.exec(`reset role`);
    await db.query(`select set_config('request.jwt.claims', '', false)`);
  }
}

beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

beforeEach(async () => {
  await db.exec(`delete from public.bookings`);
});

describe('claim_guest_bookings', () => {
  it('moves guest bookings to the account with the same verified email', async () => {
    const guest = await createUser(db, { anonymous: true });
    const guestBooking = await booking(guest, 'Ada@Example.com', 1);
    const account = await createUser(db, { email: 'ada@example.com' });

    expect(await claimForReal(account)).toBe(1);
    expect(await owner(guestBooking)).toBe(account);

    // …and the customer now sees it through RLS.
    const seen = await as(db, { role: 'authenticated', sub: account }, async (tx) =>
      (await tx.query(`select 1 from public.bookings`)).rows.length,
    );
    expect(seen).toBe(1);
  });

  it('does nothing for an unverified email', async () => {
    const guest = await createUser(db, { anonymous: true });
    const guestBooking = await booking(guest, 'grace@example.com', 2);
    const unverified = await createUser(db, { email: 'grace@example.com', confirmed: false });
    expect(await claim(unverified)).toBe(0);
    expect(await owner(guestBooking)).toBe(guest);
  });

  it("never takes a booking that already belongs to someone's account", async () => {
    const first = await createUser(db, { email: 'shared@example.com' });
    const theirs = await booking(first, 'shared@example.com', 3);
    const second = await createUser(db, { email: 'SHARED@example.com' });
    expect(await claim(second)).toBe(0);
    expect(await owner(theirs)).toBe(first);
  });

  it('does nothing for anonymous callers or other emails', async () => {
    const guest = await createUser(db, { anonymous: true });
    await booking(guest, 'ada@example.com', 4);
    expect(await claim(guest)).toBe(0);
    const someoneElse = await createUser(db, { email: 'bob@example.com' });
    expect(await claim(someoneElse)).toBe(0);
  });

  it('is not callable without a session', async () => {
    const error = await as(db, { role: 'anon' }, (tx) => tx.query(`select public.claim_guest_bookings()`)).then(
      () => null,
      (e: { code?: string }) => e,
    );
    expect(error?.code).toBe('42501');
  });
});

describe('profiles', () => {
  it('customers edit their own name, phone and language', async () => {
    const me = await createUser(db, { email: 'me@example.com' });
    const row = await as(db, { role: 'authenticated', sub: me }, async (tx) => {
      const r = await tx.query<{ full_name: string; phone: string; preferred_locale: string }>(
        `update public.profiles set full_name = 'Ada Lovelace', phone = '+44 20 7946 0000', preferred_locale = 'fr'
         where id = $1 returning full_name, phone, preferred_locale`,
        [me],
      );
      return r.rows[0];
    });
    expect(row).toEqual({ full_name: 'Ada Lovelace', phone: '+44 20 7946 0000', preferred_locale: 'fr' });
  });

  it("can't touch anyone else's profile", async () => {
    const me = await createUser(db, { email: 'me2@example.com' });
    const other = await createUser(db, { email: 'other@example.com' });
    const changed = await as(db, { role: 'authenticated', sub: me }, async (tx) =>
      (await tx.query(`update public.profiles set full_name = 'x' where id = $1`, [other])).affectedRows,
    );
    expect(changed).toBe(0);
  });
});
