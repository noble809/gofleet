// @vitest-environment node
/**
 * Runs the real Supabase migrations + seed in PGlite and checks the rules that
 * must hold in the database itself, not just in the UI:
 * no double-booking, server-only confirmation, price integrity, RLS per role,
 * and private licence photos.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { as, createTestDb, createUser, SEED } from './harness';

// Fixed January dates two years ahead: always in the future, never across a DST change.
const YEAR = new Date().getUTCFullYear() + 2;
const at = (day: number, hour = 10) =>
  `${YEAR}-01-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00Z`;

let db: PGlite;
let customerA: string;
let customerB: string;
let staff: string;
let admin: string;

type Payload = Record<string, unknown>;

function holdPayload(userId: string, overrides: Payload = {}): Payload {
  // Design sample: Range Rover Sport, 4 days × £145 + Full £24/day + child seat £6/day = £700
  return {
    car_id: SEED.carRangeRoverLondon,
    user_id: userId,
    contact_name: 'Ada Lovelace',
    contact_email: 'Ada@Example.com',
    locale: 'en',
    pickup_at: at(10),
    return_at: at(14),
    pickup_type: 'branch',
    days: 4,
    daily_price: 145_00,
    delivery_fee: 0,
    total_price: 700_00,
    currency: 'GBP',
    extras: [
      { extra_id: SEED.extraFullGbp, quantity: 1, price_snapshot: 24_00, line_total: 96_00 },
      { extra_id: SEED.extraChildSeatGbp, quantity: 1, price_snapshot: 6_00, line_total: 24_00 },
    ],
    drivers: [
      {
        is_primary: true,
        full_name: 'Ada Lovelace',
        date_of_birth: '1990-12-10',
        licence_number: 'LOVEL912100A99AB',
        licence_country: 'gb',
        licence_expiry: `${YEAR + 5}-01-01`,
        held_three_years: true,
        licence_front_path: `${userId}/front.jpg`,
        licence_back_path: `${userId}/back.jpg`,
      },
    ],
    ...overrides,
  };
}

interface BookingRow {
  id: string;
  reference: string;
  status: string;
  total_price: number;
  currency: string;
  hold_expires_at: string;
}

/** Place a hold as the server (service role) and keep it (not rolled back). */
async function hold(payload: Payload): Promise<BookingRow> {
  await db.exec(`set role service_role`);
  try {
    const { rows } = await db.query<BookingRow>(`select * from public.create_booking_hold($1::jsonb)`, [payload]);
    return rows[0]!;
  } finally {
    await db.exec(`reset role`);
  }
}

async function confirm(id: string) {
  await db.query(
    `update public.bookings set status = 'confirmed', paid_at = now(), stripe_payment_id = 'pi_test_' || left(md5(id::text), 8) where id = $1`,
    [id],
  );
}

async function expectPgError(promise: Promise<unknown>, code: string, message?: RegExp) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e as { code?: string; message?: string },
  );
  expect(error, 'expected a database error').not.toBeNull();
  expect(error!.code).toBe(code);
  if (message) expect(error!.message).toMatch(message);
}

beforeAll(async () => {
  db = await createTestDb();
  customerA = await createUser(db, { email: 'a@example.com' });
  customerB = await createUser(db, { email: 'b@example.com' });
  staff = await createUser(db, { email: 'staff@gofleet.test', role: 'staff' });
  admin = await createUser(db, { email: 'admin@gofleet.test', role: 'admin' });
}, 60_000);

beforeEach(async () => {
  await db.exec(`delete from public.bookings; delete from public.maintenance_blocks; delete from storage.objects;`);
});

describe('seed', () => {
  it('has 7 branches and 15 cars, priced in the branch currency', async () => {
    const { rows } = await db.query<{ country: string; currency: string; n: number }>(
      `select country, currency, count(*)::int as n from public.car_listings group by 1, 2 order by 1`,
    );
    expect(rows).toEqual([
      { country: 'FR', currency: 'EUR', n: 8 },
      { country: 'GB', currency: 'GBP', n: 7 },
    ]);
    const branches = await db.query<{ n: number }>(`select count(*)::int as n from public.branches`);
    expect(branches.rows[0]!.n).toBe(7);
  });

  it('resolves the category price unless the car overrides it', async () => {
    const { rows } = await db.query<{ slug: string; daily_price: number }>(
      `select slug, daily_price from public.car_listings where slug in ('range-rover-sport-london', 'range-rover-sport-paris', 'bmw-x5-heathrow') order by slug`,
    );
    expect(rows).toEqual([
      { slug: 'bmw-x5-heathrow', daily_price: 135_00 },
      { slug: 'range-rover-sport-london', daily_price: 145_00 },
      { slug: 'range-rover-sport-paris', daily_price: 169_00 },
    ]);
  });

  it('derives currency from the country, never by hand', async () => {
    await expectPgError(db.query(`update public.branches set currency = 'EUR' where code = 'LON'`), '428C9');
  });
});

describe('no double-booking', () => {
  it('places a hold with the design sample total and a GF reference', async () => {
    const booking = await hold(holdPayload(customerA));
    expect(booking).toMatchObject({ status: 'pending', total_price: 700_00, currency: 'GBP' });
    expect(booking.reference).toMatch(/^GF-LON-\d{5}$/);
    const holdMs = new Date(booking.hold_expires_at).getTime() - Date.now();
    expect(holdMs).toBeGreaterThan(14 * 60_000);
    expect(holdMs).toBeLessThanOrEqual(15 * 60_000);
  });

  it('rejects an overlapping booking for the same car (exclusion constraint)', async () => {
    await hold(holdPayload(customerA));
    await expectPgError(
      hold(holdPayload(customerB, { pickup_at: at(13), return_at: at(15), days: 2, total_price: 2 * 175_00 + 0, extras: [
        { extra_id: SEED.extraFullGbp, quantity: 1, price_snapshot: 24_00, line_total: 48_00 },
        { extra_id: SEED.extraChildSeatGbp, quantity: 1, price_snapshot: 6_00, line_total: 12_00 },
      ] })),
      '23P01',
    );
  });

  it('rejects overlaps even when inserted directly, bypassing the function', async () => {
    const first = await hold(holdPayload(customerA));
    await expectPgError(
      db.query(
        `insert into public.bookings (reference, car_id, branch_id, contact_name, contact_email, period, status, hold_expires_at, days, daily_price, total_price, currency)
         select 'GF-LON-00001', car_id, branch_id, 'X', 'x@example.com', tstzrange($1, $2, '[)'), 'pending', now() + interval '15 min', 1, 145_00, 145_00, 'GBP'
         from public.bookings where id = $3`,
        [at(11), at(12), first.id],
      ),
      '23P01',
    );
  });

  it('allows back-to-back bookings (return 10:00, next pick-up 10:00)', async () => {
    await hold(holdPayload(customerA));
    const next = await hold(
      holdPayload(customerB, {
        pickup_at: at(14),
        return_at: at(15),
        days: 1,
        total_price: 145_00 + 24_00 + 6_00,
        extras: [
          { extra_id: SEED.extraFullGbp, quantity: 1, price_snapshot: 24_00, line_total: 24_00 },
          { extra_id: SEED.extraChildSeatGbp, quantity: 1, price_snapshot: 6_00, line_total: 6_00 },
        ],
      }),
    );
    expect(next.status).toBe('pending');
  });

  it('lets a different car be booked for the same dates', async () => {
    await hold(holdPayload(customerA));
    const tesla = await hold(
      holdPayload(customerB, { car_id: SEED.carTeslaLondon, daily_price: 99_00, total_price: 4 * 99_00, extras: [] }),
    );
    expect(tesla.status).toBe('pending');
  });

  it('frees the car when a booking is cancelled', async () => {
    const first = await hold(holdPayload(customerA));
    await db.query(`update public.bookings set status = 'cancelled' where id = $1`, [first.id]);
    expect((await hold(holdPayload(customerB))).status).toBe('pending');
  });

  it('releases an expired unpaid hold before placing a new one', async () => {
    const stale = await hold(holdPayload(customerA));
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [stale.id]);
    const fresh = await hold(holdPayload(customerB));
    expect(fresh.status).toBe('pending');
    const { rows } = await db.query<{ status: string; cancelled_reason: string }>(
      `select status, cancelled_reason from public.bookings where id = $1`,
      [stale.id],
    );
    expect(rows[0]).toEqual({ status: 'cancelled', cancelled_reason: 'hold_expired' });
  });

  it('blocks bookings during maintenance, and maintenance over bookings', async () => {
    await db.query(`insert into public.maintenance_blocks (car_id, period, reason) values ($1, tstzrange($2, $3, '[)'), 'Service')`, [
      SEED.carRangeRoverLondon,
      at(12),
      at(20),
    ]);
    await expectPgError(hold(holdPayload(customerA)), '23P01', /maintenance/);

    await db.exec(`delete from public.maintenance_blocks`);
    await hold(holdPayload(customerA));
    await expectPgError(
      db.query(`insert into public.maintenance_blocks (car_id, period) values ($1, tstzrange($2, $3, '[)'))`, [
        SEED.carRangeRoverLondon,
        at(11),
        at(12),
      ]),
      '23P01',
      /booking/,
    );
  });
});

describe('availability search', () => {
  it('lists only free cars in the requested market', async () => {
    const search = async (country: string) =>
      as(db, { role: 'anon' }, async (tx) => {
        const { rows } = await tx.query<{ slug: string; currency: string }>(
          `select slug, currency from public.search_available_cars($1, $2, $3)`,
          [country, at(10), at(14)],
        );
        return rows;
      });

    expect(await search('GB')).toHaveLength(7);
    expect((await search('FR')).every((r) => r.currency === 'EUR')).toBe(true);

    await hold(holdPayload(customerA));
    const gb = await search('GB');
    expect(gb).toHaveLength(6);
    expect(gb.map((r) => r.slug)).not.toContain('range-rover-sport-london');
  });

  it('treats an expired hold as free', async () => {
    const stale = await hold(holdPayload(customerA));
    await db.query(`update public.bookings set hold_expires_at = now() - interval '1 minute' where id = $1`, [stale.id]);
    const free = await as(db, { role: 'anon' }, async (tx) => {
      const { rows } = await tx.query<{ ok: boolean }>(`select public.is_car_available($1, $2, $3) as ok`, [
        SEED.carRangeRoverLondon,
        at(10),
        at(14),
      ]);
      return rows[0]!.ok;
    });
    expect(free).toBe(true);
  });

  it('rejects a return before pick-up', async () => {
    await expectPgError(db.query(`select * from public.search_available_cars('GB', $1, $2)`, [at(14), at(10)]), '22023');
  });
});

describe('server recalculates — tampered holds are rejected', () => {
  const cases: Array<[string, (u: string) => Payload, RegExp]> = [
    ['wrong total', (u) => holdPayload(u, { total_price: 1_00 }), /Total/],
    ['wrong daily price', (u) => holdPayload(u, { daily_price: 1_00 }), /Daily price/],
    ['wrong days', (u) => holdPayload(u, { days: 1 }), /Days/],
    ['euro price on an English car', (u) => holdPayload(u, { currency: 'EUR' }), /Currency/],
    [
      'euro extra on a pound booking',
      (u) => holdPayload(u, { extras: [{ extra_id: SEED.extraFullEur, quantity: 1, price_snapshot: 28_00, line_total: 112_00 }] }),
      /Extra not available/,
    ],
    [
      'discounted extra',
      (u) => holdPayload(u, { extras: [{ extra_id: SEED.extraFullGbp, quantity: 1, price_snapshot: 1_00, line_total: 4_00 }] }),
      /does not match/,
    ],
    [
      'too many child seats',
      (u) => holdPayload(u, { extras: [{ extra_id: SEED.extraChildSeatGbp, quantity: 9, price_snapshot: 6_00, line_total: 216_00 }] }),
      /quantity/,
    ],
    ['delivery without the fee', (u) => holdPayload(u, { pickup_type: 'delivery', delivery_address: '1 Example St' }), /Delivery fee/],
    ['pick-up in the past', (u) => holdPayload(u, { pickup_at: '2020-01-10T10:00:00Z', return_at: '2020-01-14T10:00:00Z' }), /future/],
  ];

  it.each(cases)('%s', async (_label, build, message) => {
    await expectPgError(hold(build(customerA)), '22023', message);
  });

  it('requires exactly one main driver', async () => {
    const payload = holdPayload(customerA);
    const [driver] = payload.drivers as Payload[];
    await expectPgError(hold({ ...payload, drivers: [{ ...driver, is_primary: false }] }), '22023', /main driver/);
  });

  it('rejects a licence that expires before the return date', async () => {
    const payload = holdPayload(customerA);
    const [driver] = payload.drivers as Payload[];
    await expectPgError(hold({ ...payload, drivers: [{ ...driver, licence_expiry: `${YEAR}-01-12` }] }), '22023', /expires/);
  });

  it("rejects licence photos from someone else's folder", async () => {
    const payload = holdPayload(customerA);
    const [driver] = payload.drivers as Payload[];
    await expectPgError(
      hold({ ...payload, drivers: [{ ...driver, licence_front_path: `${customerB}/front.jpg` }] }),
      '42501',
    );
  });

  it('requires the 3-year licence checkbox', async () => {
    const payload = holdPayload(customerA);
    const [driver] = payload.drivers as Payload[];
    await expectPgError(hold({ ...payload, drivers: [{ ...driver, held_three_years: false }] }), '23514');
  });

  it('counts days on the branch clock like rentalDays()', async () => {
    // Paris: 10:00 → 10:30 four days later = 5 days, priced at 169 €/day.
    const booking = await hold(
      holdPayload(customerA, {
        car_id: SEED.carRangeRoverParis,
        currency: 'EUR',
        pickup_at: at(10, 9),
        return_at: `${YEAR}-01-14T09:30:00Z`,
        days: 5,
        daily_price: 169_00,
        total_price: 5 * 169_00,
        extras: [],
      }),
    );
    expect(booking.total_price).toBe(845_00);
    expect(booking.reference).toMatch(/^GF-PAR-/);
  });
});

describe('RLS: who sees what', () => {
  it('anon can browse the catalogue but not bookings, drivers or maintenance', async () => {
    await hold(holdPayload(customerA));
    const counts = await as(db, { role: 'anon' }, async (tx) => {
      const q = async (sql: string) => (await tx.query<{ n: number }>(sql)).rows[0]!.n;
      return {
        cars: await q(`select count(*)::int as n from public.car_listings`),
        extras: await q(`select count(*)::int as n from public.extras`),
        bookings: await q(`select count(*)::int as n from public.bookings`),
        drivers: await q(`select count(*)::int as n from public.drivers`),
        maintenance: await q(`select count(*)::int as n from public.maintenance_blocks`),
      };
    });
    expect(counts).toEqual({ cars: 15, extras: 14, bookings: 0, drivers: 0, maintenance: 0 });
  });

  it('hides inactive cars from customers but not from staff', async () => {
    await db.query(`update public.cars set is_active = false where id = $1`, [SEED.carTeslaLondon]);
    try {
      const count = (claims: Parameters<typeof as>[1]) =>
        as(db, claims, async (tx) => (await tx.query<{ n: number }>(`select count(*)::int as n from public.cars`)).rows[0]!.n);
      expect(await count({ role: 'anon' })).toBe(14);
      expect(await count({ role: 'authenticated', sub: staff })).toBe(15);
    } finally {
      await db.query(`update public.cars set is_active = true where id = $1`, [SEED.carTeslaLondon]);
    }
  });

  it('customers see only their own bookings and drivers; staff see all', async () => {
    await hold(holdPayload(customerA));
    await hold(holdPayload(customerB, { car_id: SEED.carTeslaLondon, daily_price: 99_00, total_price: 4 * 99_00, extras: [] }));

    const seen = (sub: string) =>
      as(db, { role: 'authenticated', sub }, async (tx) => ({
        bookings: (await tx.query<{ user_id: string }>(`select user_id from public.bookings`)).rows.map((r) => r.user_id),
        drivers: (await tx.query(`select 1 from public.drivers`)).rows.length,
        extras: (await tx.query(`select 1 from public.booking_extras`)).rows.length,
      }));

    expect(await seen(customerA)).toEqual({ bookings: [customerA], drivers: 1, extras: 2 });
    expect(await seen(customerB)).toEqual({ bookings: [customerB], drivers: 1, extras: 0 });
    expect((await seen(staff)).bookings).toHaveLength(2);
  });

  it('clients cannot create bookings or place holds', async () => {
    await expectPgError(
      as(db, { role: 'authenticated', sub: customerA }, (tx) =>
        tx.query(`select public.create_booking_hold($1::jsonb)`, [holdPayload(customerA)]),
      ),
      '42501',
    );
    await expectPgError(
      as(db, { role: 'authenticated', sub: customerA }, (tx) =>
        tx.query(`insert into public.bookings (reference) values ('GF-LON-12345')`),
      ),
      '42501',
    );
  });

  it('customers cannot change a booking, even their own', async () => {
    const booking = await hold(holdPayload(customerA));
    const updated = await as(db, { role: 'authenticated', sub: customerA }, async (tx) => {
      const r = await tx.query(`update public.bookings set status = 'cancelled' where id = $1`, [booking.id]);
      return r.affectedRows;
    });
    expect(updated).toBe(0);
    await expectPgError(
      as(db, { role: 'authenticated', sub: customerA }, (tx) =>
        tx.query(`update public.bookings set total_price = 1 where id = $1`, [booking.id]),
      ),
      '42501',
    );
  });

  it('only the payment webhook (service role) can confirm a pending booking', async () => {
    const booking = await hold(holdPayload(customerA));
    await expectPgError(
      as(db, { role: 'authenticated', sub: staff }, (tx) =>
        tx.query(`update public.bookings set status = 'confirmed' where id = $1`, [booking.id]),
      ),
      '42501',
      /webhook/,
    );
    // And never without a recorded payment, whoever tries.
    await expectPgError(db.query(`update public.bookings set status = 'confirmed' where id = $1`, [booking.id]), '23514');
  });

  it('staff move a paid booking along the allowed statuses', async () => {
    const booking = await hold(holdPayload(customerA));
    await confirm(booking.id);
    const step = (status: string) =>
      as(db, { role: 'authenticated', sub: staff }, (tx) =>
        tx.query(`update public.bookings set status = $1::public.booking_status where id = $2`, [status, booking.id]),
      );

    await expectPgError(step('returned'), '22023', /confirmed to returned/);
    await expectPgError(step('out_for_delivery'), '22023'); // branch pick-up, not delivery
    await step('picked_up'); // allowed (rolled back by `as`)
  });

  it('staff cancel an unpaid hold directly; customers cannot', async () => {
    const booking = await hold(holdPayload(customerA));
    const cancel = (sub: string) =>
      as(db, { role: 'authenticated', sub }, async (tx) => {
        const r = await tx.query<{ status: string; cancelled_reason: string }>(
          `update public.bookings set status = 'cancelled', cancelled_reason = 'staff' where id = $1 returning status, cancelled_reason`,
          [booking.id],
        );
        return r.rows;
      });

    expect(await cancel(staff)).toEqual([{ status: 'cancelled', cancelled_reason: 'staff' }]);
    expect(await cancel(customerA)).toEqual([]); // RLS: a customer's update matches no rows, even on their own booking
  });

  it('a paid booking is only cancelled through cancel-booking, which refunds it', async () => {
    const booking = await hold(holdPayload(customerA));
    await confirm(booking.id);
    await expectPgError(
      as(db, { role: 'authenticated', sub: staff }, (tx) =>
        tx.query(`update public.bookings set status = 'cancelled', cancelled_reason = 'staff' where id = $1`, [booking.id]),
      ),
      '42501',
      /cancel-booking/,
    );

    // The server path marks the refund as due in the same update.
    const { rows } = await db.query<{ refund_due: boolean; paid: boolean }>(`select * from public.staff_cancel_booking($1, $2)`, [booking.id, staff]);
    expect(rows[0]).toMatchObject({ refund_due: true, paid: true });
    const row = (await db.query<{ status: string; refund_status: string }>(`select status, refund_status from public.bookings where id = $1`, [booking.id])).rows[0];
    expect(row).toEqual({ status: 'cancelled', refund_status: 'due' });

    // Nobody can write the refund columns from the browser, and a refund is always recorded with its id.
    await expectPgError(
      as(db, { role: 'authenticated', sub: staff }, (tx) => tx.query(`update public.bookings set refund_status = 'refunded' where id = $1`, [booking.id])),
      '42501',
    );
    await expectPgError(db.query(`update public.bookings set refund_status = 'refunded' where id = $1`, [booking.id]), '23514');
    const unpaid = await hold(holdPayload(customerB, { pickup_at: at(20), return_at: at(24) }));
    await expectPgError(db.query(`update public.bookings set refund_status = 'due' where id = $1`, [unpaid.id]), '23514');
  });

  it('records who checked a licence', async () => {
    const booking = await hold(holdPayload(customerA));
    const row = await as(db, { role: 'authenticated', sub: staff }, async (tx) => {
      const r = await tx.query<{ licence_status: string; licence_checked_by: string }>(
        `update public.bookings set licence_status = 'checked' where id = $1 returning licence_status, licence_checked_by`,
        [booking.id],
      );
      return r.rows[0];
    });
    expect(row).toEqual({ licence_status: 'checked', licence_checked_by: staff });
  });

  it('users cannot promote themselves; admins can change roles', async () => {
    await expectPgError(
      as(db, { role: 'authenticated', sub: customerA }, (tx) =>
        tx.query(`update public.profiles set role = 'admin' where id = $1`, [customerA]),
      ),
      '42501',
    );
    const role = await as(db, { role: 'authenticated', sub: admin }, async (tx) => {
      const r = await tx.query<{ role: string }>(`update public.profiles set role = 'staff' where id = $1 returning role`, [customerA]);
      return r.rows[0]?.role;
    });
    expect(role).toBe('staff');
  });

  it('only admins edit cars and prices', async () => {
    const edit = (sub: string) =>
      as(db, { role: 'authenticated', sub }, async (tx) => {
        const r = await tx.query(`update public.cars set daily_price = 100 where id = $1`, [SEED.carTeslaLondon]);
        return r.affectedRows;
      });
    expect(await edit(customerA)).toBe(0);
    expect(await edit(staff)).toBe(0);
    expect(await edit(admin)).toBe(1);
  });

  it('guests find a booking by reference + email only', async () => {
    const booking = await hold(holdPayload(customerA));
    const find = (ref: string, email: string) =>
      as(db, { role: 'anon' }, async (tx) => (await tx.query(`select * from public.find_booking($1, $2)`, [ref, email])).rows);
    expect(await find(booking.reference.toLowerCase(), ' ada@example.COM ')).toHaveLength(1);
    expect(await find(booking.reference, 'someone@else.com')).toHaveLength(0);
  });

  it('guests see the refund of a cancelled booking', async () => {
    const booking = await hold(holdPayload(customerA, { pickup_at: at(25), return_at: at(29) }));
    await confirm(booking.id);
    await db.query(`select * from public.staff_cancel_booking($1, $2)`, [booking.id, staff]);
    await db.query(`select public.mark_booking_refunded($1, 're_test_1')`, [booking.id]);

    const rows = await as(db, { role: 'anon' }, async (tx) =>
      (await tx.query<{ status: string; refund_status: string; refunded_at: Date | null }>(`select * from public.find_booking($1, $2)`, [booking.reference, 'ada@example.com'])).rows,
    );
    expect(rows[0]).toMatchObject({ status: 'cancelled', refund_status: 'refunded' });
    expect(rows[0]!.refunded_at).not.toBeNull();
  });
});

describe('licence photos (private storage)', () => {
  const upload = (sub: string, name: string) =>
    as(db, { role: 'authenticated', sub }, (tx) =>
      tx.query(`insert into storage.objects (bucket_id, name, owner) values ('licences', $1, $2)`, [name, sub]),
    );

  it('the bucket is private', async () => {
    const { rows } = await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'licences'`);
    expect(rows[0]!.public).toBe(false);
  });

  it('users upload only into their own folder', async () => {
    await upload(customerA, `${customerA}/front.jpg`);
    await expectPgError(upload(customerA, `${customerB}/front.jpg`), '42501');
    await expectPgError(
      as(db, { role: 'anon' }, (tx) => tx.query(`insert into storage.objects (bucket_id, name) values ('licences', 'x/front.jpg')`)),
      '42501',
    );
  });

  it('only the uploader and staff can read a photo', async () => {
    await db.query(`insert into storage.objects (bucket_id, name, owner) values ('licences', $1, $2)`, [`${customerA}/front.jpg`, customerA]);
    const visible = (claims: Parameters<typeof as>[1]) =>
      as(db, claims, async (tx) => (await tx.query(`select name from storage.objects where bucket_id = 'licences'`)).rows.length);
    expect(await visible({ role: 'authenticated', sub: customerA })).toBe(1);
    expect(await visible({ role: 'authenticated', sub: staff })).toBe(1);
    expect(await visible({ role: 'authenticated', sub: customerB })).toBe(0);
    expect(await visible({ role: 'anon' })).toBe(0);
  });
});

describe('status rules in the browser match the database', () => {
  it('transitionAllowed() agrees with booking_transition_allowed() for every combination', async () => {
    const { transitionAllowed, ALL_STATUSES } = await import('../../src/lib/bookingStatus.ts');
    for (const from of ALL_STATUSES) {
      for (const to of ALL_STATUSES) {
        for (const pickup of ['branch', 'delivery'] as const) {
          const { rows } = await db.query<{ ok: boolean }>(
            `select public.booking_transition_allowed($1::public.booking_status, $2::public.booking_status, $3::public.pickup_type) as ok`,
            [from, to, pickup],
          );
          expect(transitionAllowed(from, to, pickup), `${from} → ${to} (${pickup})`).toBe(rows[0]!.ok);
        }
      }
    }
  });
});
