-- GoFleet schema: branches, cars, prices, extras, profiles, bookings, drivers, maintenance.
-- Money: integer minor units (pence / cents) + currency. Time: timestamptz / tstzrange in UTC.
-- See PROJECT.md §10 (data model) and CLAUDE.md (bookings, availability, access).

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.car_category as enum ('suv', 'luxury', 'electric', 'van');
create type public.transmission as enum ('automatic', 'manual');
create type public.fuel_type as enum ('petrol', 'diesel', 'hybrid', 'electric');
create type public.pickup_type as enum ('branch', 'delivery');
create type public.booking_status as enum (
  'pending', 'confirmed', 'out_for_delivery', 'picked_up', 'returned', 'cancelled'
);
create type public.extra_kind as enum ('protection', 'addon');
create type public.extra_pricing as enum ('per_day', 'per_booking');
create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.licence_status as enum ('pending', 'checked', 'rejected');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- A well-formed booking/maintenance period: finite, non-empty, [start, end).
create function public.is_valid_period(p tstzrange) returns boolean
language sql immutable set search_path = '' as $$
  select not isempty(p)
     and not lower_inf(p) and not upper_inf(p)
     and lower_inc(p) and not upper_inc(p);
$$;

-- ---------------------------------------------------------------------------
-- Branches — currency follows the country (GB → GBP, FR → EUR), never set by hand
-- ---------------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{3}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  country text not null check (country in ('GB', 'FR')),
  currency text not null generated always as (case country when 'GB' then 'GBP' else 'EUR' end) stored,
  timezone text not null,
  address_line text not null,
  city text not null,
  postcode text not null,
  latitude double precision not null,
  longitude double precision not null,
  delivery_radius_km integer not null default 25 check (delivery_radius_km > 0),
  -- TODO(open-question #4): delivery fee model. v1 = flat fee per branch, in branch currency.
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  opens_at time not null default '07:00',
  closes_at time not null default '22:00',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (closes_at > opens_at)
);
create trigger branches_updated_at before update on public.branches
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Prices — daily price per category per currency; a car may override it
-- ---------------------------------------------------------------------------
create table public.category_prices (
  category public.car_category not null,
  currency text not null check (currency in ('GBP', 'EUR')),
  daily_price integer not null check (daily_price > 0),
  updated_at timestamptz not null default now(),
  primary key (category, currency)
);
create trigger category_prices_updated_at before update on public.category_prices
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Cars
-- ---------------------------------------------------------------------------
create table public.cars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  branch_id uuid not null references public.branches (id),
  make text not null,
  model text not null,
  year smallint not null check (year between 2000 and 2100),
  category public.car_category not null,
  seats smallint not null check (seats between 1 and 9),
  doors smallint not null default 5 check (doors between 2 and 5),
  luggage smallint not null default 2 check (luggage between 0 and 10),
  transmission public.transmission not null default 'automatic',
  fuel public.fuel_type not null,
  range_km integer check (range_km > 0),
  -- Per-car override in the branch currency; null = category price.
  daily_price integer check (daily_price > 0),
  photos text[] not null default '{}',
  description_en text not null default '',
  description_fr text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((fuel = 'electric') = (range_km is not null))
);
create index cars_branch_id_idx on public.cars (branch_id);
create trigger cars_updated_at before update on public.cars
  for each row execute function public.set_updated_at();

-- Cars as the site shows them: branch details + effective daily price/currency.
-- security_invoker: the caller's RLS on cars/branches applies.
create view public.car_listings with (security_invoker = true) as
select
  c.id, c.slug, c.branch_id, c.make, c.model, c.year, c.category, c.seats, c.doors,
  c.luggage, c.transmission, c.fuel, c.range_km, c.photos, c.description_en,
  c.description_fr, c.is_active,
  coalesce(c.daily_price, cp.daily_price) as daily_price,
  b.currency,
  b.code as branch_code,
  b.slug as branch_slug,
  b.name as branch_name,
  b.city as branch_city,
  b.country,
  b.timezone
from public.cars c
join public.branches b on b.id = c.branch_id
left join public.category_prices cp on cp.category = c.category and cp.currency = b.currency;

-- ---------------------------------------------------------------------------
-- Extras — one row per code and currency. Protection levels are extras of kind 'protection'.
-- TODO(open-question #5): final list and prices.
-- ---------------------------------------------------------------------------
create table public.extras (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[a-z_]+$'),
  kind public.extra_kind not null,
  currency text not null check (currency in ('GBP', 'EUR')),
  price integer not null check (price >= 0),
  pricing public.extra_pricing not null default 'per_day',
  name_en text not null,
  name_fr text not null,
  description_en text not null default '',
  description_fr text not null default '',
  excess integer check (excess >= 0),
  max_quantity smallint not null default 1 check (max_quantity >= 1),
  is_recommended boolean not null default false,
  sort_order smallint not null default 0,
  is_active boolean not null default true,
  unique (code, currency),
  check ((kind = 'protection') = (excess is not null)),
  check (kind = 'addon' or max_quantity = 1)
);

-- ---------------------------------------------------------------------------
-- Profiles — one per auth user (including anonymous guests). Role drives RLS.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  role public.user_role not null default 'customer',
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'fr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, preferred_locale)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    case when new.raw_user_meta_data ->> 'locale' = 'fr' then 'fr' else 'en' end
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role checks for RLS. security definer so policies on profiles don't recurse.
create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('staff', 'admin')
  );
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Only admins (or server-side code) may change a role — including their own.
create function public.guard_profile_role() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    raise exception 'Only an admin can change roles' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^GF-[A-Z]{3}-[0-9]{5}$'),
  car_id uuid not null references public.cars (id),
  branch_id uuid not null references public.branches (id),
  user_id uuid references auth.users (id) on delete set null,
  contact_name text not null,
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  contact_phone text,
  period tstzrange not null check (public.is_valid_period(period)),
  pickup_type public.pickup_type not null default 'branch',
  delivery_address text,
  status public.booking_status not null default 'pending',
  -- Unpaid holds expire (~15 min). Expired holds stop blocking availability and are
  -- released (set to cancelled) before a new hold is placed on the same car.
  hold_expires_at timestamptz,
  -- Price snapshot, so later price changes don't affect the booking.
  days smallint not null check (days >= 1),
  daily_price integer not null check (daily_price > 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  total_price integer not null check (total_price > 0),
  currency text not null check (currency in ('GBP', 'EUR')),
  locale text not null default 'en' check (locale in ('en', 'fr')),
  stripe_payment_intent_id text unique,
  stripe_payment_id text unique,
  paid_at timestamptz,
  licence_status public.licence_status not null default 'pending',
  licence_checked_by uuid references public.profiles (id),
  licence_checked_at timestamptz,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  check ((pickup_type = 'delivery') = (delivery_address is not null)),
  check (status <> 'out_for_delivery' or pickup_type = 'delivery'),
  check (status <> 'pending' or hold_expires_at is not null),
  -- Only a paid booking can move past pending (the Stripe webhook sets paid_at).
  check (status in ('pending', 'cancelled') or paid_at is not null),

  -- The final guard against double-booking (PROJECT.md goal 2): two active bookings
  -- for the same car can never overlap, even if two requests arrive at once.
  constraint bookings_no_overlap exclude using gist (car_id with =, period with &&)
    where (status in ('pending', 'confirmed', 'out_for_delivery', 'picked_up'))
);
create index bookings_user_id_idx on public.bookings (user_id);
create index bookings_car_id_idx on public.bookings (car_id);
create index bookings_status_idx on public.bookings (status);
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.booking_extras (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  extra_id uuid not null references public.extras (id),
  code text not null,
  quantity smallint not null check (quantity >= 1),
  price_snapshot integer not null check (price_snapshot >= 0),
  pricing public.extra_pricing not null,
  line_total integer not null check (line_total >= 0),
  primary key (booking_id, extra_id)
);

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  is_primary boolean not null default false,
  full_name text not null,
  date_of_birth date not null,
  licence_number text not null,
  licence_country text not null check (licence_country ~ '^[A-Z]{2}$'),
  licence_issued_on date,
  licence_expiry date not null,
  -- Required checkbox: licence held for 3+ years. TODO(open-question #7): age rules.
  held_three_years boolean not null check (held_three_years),
  -- Paths in the private "licences" bucket: <uploader uid>/<file>
  licence_front_path text not null,
  licence_back_path text not null,
  created_at timestamptz not null default now(),
  check (licence_issued_on is null or licence_issued_on < licence_expiry)
);
create index drivers_booking_id_idx on public.drivers (booking_id);
create unique index drivers_one_primary on public.drivers (booking_id) where is_primary;

-- ---------------------------------------------------------------------------
-- Maintenance blocks
-- ---------------------------------------------------------------------------
create table public.maintenance_blocks (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  period tstzrange not null check (public.is_valid_period(period)),
  reason text not null default '',
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint maintenance_no_overlap exclude using gist (car_id with =, period with &&)
);

-- ---------------------------------------------------------------------------
-- Availability
-- ---------------------------------------------------------------------------

-- Does this booking currently hold the car? (Expired unpaid holds don't.)
create function public.is_blocking(p_status public.booking_status, p_hold_expires_at timestamptz)
returns boolean
language sql stable set search_path = '' as $$
  select p_status in ('confirmed', 'out_for_delivery', 'picked_up')
      or (p_status = 'pending' and p_hold_expires_at > now());
$$;

create function public.is_car_available(p_car_id uuid, p_from timestamptz, p_to timestamptz)
returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
           select 1 from public.bookings b
           where b.car_id = p_car_id
             and b.period && tstzrange(p_from, p_to, '[)')
             and public.is_blocking(b.status, b.hold_expires_at)
         )
     and not exists (
           select 1 from public.maintenance_blocks m
           where m.car_id = p_car_id
             and m.period && tstzrange(p_from, p_to, '[)')
         );
$$;

-- Cars free for the whole period in one market (and optionally one branch).
create function public.search_available_cars(
  p_country text,
  p_from timestamptz,
  p_to timestamptz,
  p_branch_id uuid default null
) returns setof public.car_listings
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_to <= p_from then
    raise exception 'Return must be after pick-up' using errcode = '22023';
  end if;
  return query
    select l.*
    from public.car_listings l
    join public.branches b on b.id = l.branch_id and b.is_active
    where l.is_active
      and l.country = p_country
      and (p_branch_id is null or l.branch_id = p_branch_id)
      and public.is_car_available(l.id, p_from, p_to)
    order by l.daily_price, l.make, l.model;
end;
$$;

-- Bookings and maintenance live in different tables, so one exclusion constraint
-- can't cover both. These triggers take a per-car advisory lock and check the
-- other table, so concurrent inserts are serialised per car.
create function public.guard_booking_vs_maintenance() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('pending', 'confirmed', 'out_for_delivery', 'picked_up') then
    perform pg_advisory_xact_lock(hashtextextended(new.car_id::text, 0));
    if exists (
      select 1 from public.maintenance_blocks m
      where m.car_id = new.car_id and m.period && new.period
    ) then
      raise exception 'Car is blocked for maintenance in this period'
        using errcode = '23P01', constraint = 'bookings_vs_maintenance';
    end if;
  end if;
  return new;
end;
$$;
create trigger bookings_guard_maintenance
  before insert or update of car_id, period, status on public.bookings
  for each row execute function public.guard_booking_vs_maintenance();

create function public.guard_maintenance_vs_bookings() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.car_id::text, 0));
  if exists (
    select 1 from public.bookings b
    where b.car_id = new.car_id
      and b.period && new.period
      and public.is_blocking(b.status, b.hold_expires_at)
  ) then
    raise exception 'Car has a booking in this period'
      using errcode = '23P01', constraint = 'maintenance_vs_bookings';
  end if;
  return new;
end;
$$;
create trigger maintenance_guard_bookings
  before insert or update of car_id, period on public.maintenance_blocks
  for each row execute function public.guard_maintenance_vs_bookings();

-- ---------------------------------------------------------------------------
-- Booking status rules
-- pending → confirmed → out_for_delivery (delivery only) → picked_up → returned, + cancelled.
-- Staff move bookings along; only server code (the Stripe webhook, running as
-- service_role) may confirm a pending booking. Customers can't change bookings.
-- TODO(open-question #6): customer cancellation and refunds.
-- ---------------------------------------------------------------------------
create function public.booking_transition_allowed(
  p_from public.booking_status,
  p_to public.booking_status,
  p_pickup public.pickup_type
) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when p_from = p_to then true
    when p_to = 'cancelled' then p_from in ('pending', 'confirmed', 'out_for_delivery')
    when p_from = 'pending' then p_to = 'confirmed'
    when p_from = 'confirmed' then
      (p_to = 'out_for_delivery' and p_pickup = 'delivery')
      or (p_to = 'picked_up' and p_pickup = 'branch')
    when p_from = 'out_for_delivery' then p_to = 'picked_up'
    when p_from = 'picked_up' then p_to = 'returned'
    else false
  end;
$$;

create function public.guard_booking_update() returns trigger
language plpgsql set search_path = '' as $$
declare
  client boolean := current_user in ('anon', 'authenticated');
begin
  if not public.booking_transition_allowed(old.status, new.status, new.pickup_type) then
    raise exception 'Booking cannot go from % to %', old.status, new.status using errcode = '22023';
  end if;

  if client and old.status = 'pending' and new.status = 'confirmed' then
    raise exception 'Bookings are confirmed by the payment webhook only' using errcode = '42501';
  end if;

  if new.licence_status is distinct from old.licence_status then
    new.licence_checked_by := auth.uid();
    new.licence_checked_at := now();
  end if;
  return new;
end;
$$;
create trigger bookings_guard_update before update on public.bookings
  for each row execute function public.guard_booking_update();

-- ---------------------------------------------------------------------------
-- Booking creation (server only)
-- Called by the create-checkout Edge Function with the service role, after it has
-- recalculated the price with src/lib/pricing.ts. Releases expired holds on the car,
-- then inserts the booking as pending; the exclusion constraint is the final guard.
-- ---------------------------------------------------------------------------
create function public.release_expired_holds(p_car_id uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  released integer;
begin
  update public.bookings
     set status = 'cancelled', cancelled_reason = 'hold_expired'
   where status = 'pending'
     and hold_expires_at <= now()
     and (p_car_id is null or car_id = p_car_id);
  get diagnostics released = row_count;
  return released;
end;
$$;

create function public.generate_booking_reference(p_branch_code text) returns text
language plpgsql volatile set search_path = '' as $$
declare
  ref text;
begin
  loop
    ref := 'GF-' || p_branch_code || '-' || lpad(floor(random() * 100000)::int::text, 5, '0');
    exit when not exists (select 1 from public.bookings where reference = ref);
  end loop;
  return ref;
end;
$$;

-- p: {
--   car_id, user_id, contact_name, contact_email, contact_phone, locale,
--   pickup_at, return_at, pickup_type, delivery_address,
--   days, daily_price, delivery_fee, total_price, currency, hold_minutes,
--   extras:  [{extra_id, quantity, price_snapshot, line_total}],
--   drivers: [{is_primary, full_name, date_of_birth, licence_number, licence_country,
--              licence_issued_on, licence_expiry, held_three_years,
--              licence_front_path, licence_back_path}]
-- }
create function public.create_booking_hold(p jsonb) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_car public.cars;
  v_branch public.branches;
  v_period tstzrange;
  v_user uuid := nullif(p ->> 'user_id', '')::uuid;
  v_booking public.bookings;
  v_extra jsonb;
  v_driver jsonb;
  v_extra_row public.extras;
  v_primary_count int := 0;
  v_days int;
  v_daily_price int;
  v_delivery_fee int;
  v_line_total int;
  v_extras_total int := 0;
  v_protection_count int := 0;
begin
  select * into v_car from public.cars where id = (p ->> 'car_id')::uuid and is_active;
  if not found then
    raise exception 'Car not found' using errcode = 'P0002';
  end if;
  select * into v_branch from public.branches where id = v_car.branch_id and is_active;
  if not found then
    raise exception 'Branch not available' using errcode = 'P0002';
  end if;
  if p ->> 'currency' is distinct from v_branch.currency then
    raise exception 'Currency must be % for this branch', v_branch.currency using errcode = '22023';
  end if;

  v_period := tstzrange((p ->> 'pickup_at')::timestamptz, (p ->> 'return_at')::timestamptz, '[)');
  if lower(v_period) <= now() then
    raise exception 'Pick-up must be in the future' using errcode = '22023';
  end if;
  if coalesce((p ->> 'hold_minutes')::int, 15) not between 1 and 60 then
    raise exception 'Hold must be 1–60 minutes' using errcode = '22023';
  end if;

  -- Defence in depth: the Edge Function prices the booking with src/lib/pricing.ts;
  -- re-check its numbers against the database so a bug can't store a wrong total.
  -- Days are counted on the branch's wall clock, rounded up (same rule as rentalDays()).
  v_days := ceil(extract(epoch from (
              (upper(v_period) at time zone v_branch.timezone)
            - (lower(v_period) at time zone v_branch.timezone))) / 86400.0)::int;
  if v_days < 1 or v_days is distinct from (p ->> 'days')::int then
    raise exception 'Days do not match the period' using errcode = '22023';
  end if;

  select coalesce(v_car.daily_price, cp.daily_price) into v_daily_price
    from public.category_prices cp
   where cp.category = v_car.category and cp.currency = v_branch.currency;
  v_daily_price := coalesce(v_daily_price, v_car.daily_price);
  if v_daily_price is distinct from (p ->> 'daily_price')::int then
    raise exception 'Daily price does not match' using errcode = '22023';
  end if;

  v_delivery_fee := case when p ->> 'pickup_type' = 'delivery' then v_branch.delivery_fee else 0 end;
  if v_delivery_fee is distinct from coalesce((p ->> 'delivery_fee')::int, 0) then
    raise exception 'Delivery fee does not match' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_car.id::text, 0));
  perform public.release_expired_holds(v_car.id);

  insert into public.bookings (
    reference, car_id, branch_id, user_id, contact_name, contact_email, contact_phone,
    period, pickup_type, delivery_address, status, hold_expires_at,
    days, daily_price, delivery_fee, total_price, currency, locale
  ) values (
    public.generate_booking_reference(v_branch.code),
    v_car.id, v_branch.id, v_user,
    p ->> 'contact_name', p ->> 'contact_email', nullif(p ->> 'contact_phone', ''),
    v_period,
    coalesce((p ->> 'pickup_type')::public.pickup_type, 'branch'),
    nullif(p ->> 'delivery_address', ''),
    'pending',
    now() + make_interval(mins => coalesce((p ->> 'hold_minutes')::int, 15)),
    (p ->> 'days')::smallint,
    (p ->> 'daily_price')::int,
    coalesce((p ->> 'delivery_fee')::int, 0),
    (p ->> 'total_price')::int,
    p ->> 'currency',
    coalesce(p ->> 'locale', 'en')
  ) returning * into v_booking;

  for v_extra in select * from jsonb_array_elements(coalesce(p -> 'extras', '[]'::jsonb)) loop
    select * into v_extra_row from public.extras
     where id = (v_extra ->> 'extra_id')::uuid and is_active and currency = v_booking.currency;
    if not found then
      raise exception 'Extra not available in %', v_booking.currency using errcode = '22023';
    end if;
    if (v_extra ->> 'quantity')::int not between 1 and v_extra_row.max_quantity then
      raise exception 'Invalid quantity for %', v_extra_row.code using errcode = '22023';
    end if;
    if (v_extra ->> 'price_snapshot')::int is distinct from v_extra_row.price then
      raise exception 'Price of % does not match', v_extra_row.code using errcode = '22023';
    end if;
    v_line_total := v_extra_row.price * (v_extra ->> 'quantity')::int
                  * case v_extra_row.pricing when 'per_day' then v_days else 1 end;
    if v_line_total is distinct from (v_extra ->> 'line_total')::int then
      raise exception 'Line total of % does not match', v_extra_row.code using errcode = '22023';
    end if;
    if v_extra_row.kind = 'protection' then
      v_protection_count := v_protection_count + 1;
    end if;
    v_extras_total := v_extras_total + v_line_total;
    insert into public.booking_extras (booking_id, extra_id, code, quantity, price_snapshot, pricing, line_total)
    values (
      v_booking.id, v_extra_row.id, v_extra_row.code,
      (v_extra ->> 'quantity')::smallint,
      v_extra_row.price,
      v_extra_row.pricing,
      v_line_total
    );
  end loop;

  if v_protection_count > 1 then
    raise exception 'Choose one protection level' using errcode = '22023';
  end if;
  if v_booking.total_price <> v_daily_price * v_days + v_extras_total + v_delivery_fee then
    raise exception 'Total does not match' using errcode = '22023';
  end if;

  for v_driver in select * from jsonb_array_elements(coalesce(p -> 'drivers', '[]'::jsonb)) loop
    -- Licence photos must be the uploader's own files.
    if v_user is null
       or split_part(v_driver ->> 'licence_front_path', '/', 1) <> v_user::text
       or split_part(v_driver ->> 'licence_back_path', '/', 1) <> v_user::text then
      raise exception 'Licence photos must belong to the booking user' using errcode = '42501';
    end if;
    if (v_driver ->> 'licence_expiry')::date < upper(v_period)::date then
      raise exception 'Licence expires before the return date' using errcode = '22023';
    end if;
    if coalesce((v_driver ->> 'is_primary')::boolean, false) then
      v_primary_count := v_primary_count + 1;
    end if;
    insert into public.drivers (
      booking_id, is_primary, full_name, date_of_birth, licence_number, licence_country,
      licence_issued_on, licence_expiry, held_three_years, licence_front_path, licence_back_path
    ) values (
      v_booking.id,
      coalesce((v_driver ->> 'is_primary')::boolean, false),
      v_driver ->> 'full_name',
      (v_driver ->> 'date_of_birth')::date,
      v_driver ->> 'licence_number',
      upper(v_driver ->> 'licence_country'),
      nullif(v_driver ->> 'licence_issued_on', '')::date,
      (v_driver ->> 'licence_expiry')::date,
      coalesce((v_driver ->> 'held_three_years')::boolean, false),
      v_driver ->> 'licence_front_path',
      v_driver ->> 'licence_back_path'
    );
  end loop;

  if v_primary_count <> 1 then
    raise exception 'A booking needs exactly one main driver' using errcode = '22023';
  end if;

  return v_booking;
end;
$$;

-- ---------------------------------------------------------------------------
-- Guest access: look a booking up by reference + email.
-- TODO(open-question #9): reference + email for now; a signed email link may follow.
-- ---------------------------------------------------------------------------
create function public.find_booking(p_reference text, p_email text)
returns table (
  reference text,
  status public.booking_status,
  pickup_at timestamptz,
  return_at timestamptz,
  pickup_type public.pickup_type,
  total_price integer,
  currency text,
  locale text,
  car_make text,
  car_model text,
  car_category public.car_category,
  branch_name text,
  branch_timezone text
)
language sql stable security definer set search_path = '' as $$
  select b.reference, b.status, lower(b.period), upper(b.period), b.pickup_type,
         b.total_price, b.currency, b.locale, c.make, c.model, c.category, br.name, br.timezone
  from public.bookings b
  join public.cars c on c.id = b.car_id
  join public.branches br on br.id = b.branch_id
  where b.reference = upper(trim(p_reference))
    and lower(b.contact_email) = lower(trim(p_email));
$$;
