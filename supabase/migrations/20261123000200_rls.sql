-- Row Level Security on every table. Roles come from profiles.role via
-- public.is_staff() / public.is_admin() — never just hidden in the UI.
--
-- Guest  (anon or anonymous-auth user): browse; see own bookings; look one up by ref + email.
-- Customer: as guest, plus their profile.
-- Staff:  read all bookings, drivers, customers; change booking status and licence check.
-- Admin:  also cars, prices, branches, extras, maintenance blocks, roles.
-- Bookings are created only by the create-checkout Edge Function (service role).

alter table public.branches enable row level security;
alter table public.category_prices enable row level security;
alter table public.cars enable row level security;
alter table public.extras enable row level security;
alter table public.profiles enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_extras enable row level security;
alter table public.drivers enable row level security;
alter table public.maintenance_blocks enable row level security;

-- ---------------------------------------------------------------------------
-- Catalogue: public read (active rows), admin write
-- ---------------------------------------------------------------------------
create policy "branches: read active" on public.branches
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "branches: admin write" on public.branches
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "category prices: read" on public.category_prices
  for select to anon, authenticated using (true);
create policy "category prices: admin write" on public.category_prices
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "cars: read active" on public.cars
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "cars: admin write" on public.cars
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "extras: read active" on public.extras
  for select to anon, authenticated using (is_active or public.is_staff());
create policy "extras: admin write" on public.extras
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Profiles: own row, staff read all, admin manage. Role changes are also guarded
-- by the profiles_guard_role trigger.
-- ---------------------------------------------------------------------------
create policy "profiles: read own or staff" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_staff());
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: admin update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, phone, preferred_locale, role) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Bookings: customers read their own; staff read all and move status along.
-- No client inserts or deletes.
-- ---------------------------------------------------------------------------
create policy "bookings: read own or staff" on public.bookings
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
create policy "bookings: staff update" on public.bookings
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

revoke insert, update, delete on public.bookings from anon, authenticated;
grant update (status, licence_status, cancelled_reason) on public.bookings to authenticated;

create policy "booking extras: read with booking" on public.booking_extras
  for select to authenticated using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and (b.user_id = (select auth.uid()) or public.is_staff())
    )
  );
revoke insert, update, delete on public.booking_extras from anon, authenticated;

create policy "drivers: read with booking" on public.drivers
  for select to authenticated using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and (b.user_id = (select auth.uid()) or public.is_staff())
    )
  );
revoke insert, update, delete on public.drivers from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Maintenance: staff read, admin write
-- ---------------------------------------------------------------------------
create policy "maintenance: staff read" on public.maintenance_blocks
  for select to authenticated using (public.is_staff());
create policy "maintenance: admin write" on public.maintenance_blocks
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Functions: expose only what clients need
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.search_available_cars(text, timestamptz, timestamptz, uuid) to anon, authenticated;
grant execute on function public.is_car_available(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.find_booking(text, text) to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
-- Called from CHECK constraints and trigger bodies evaluated as the caller
-- (e.g. staff updating a booking, admin adding a maintenance block):
grant execute on function public.is_blocking(public.booking_status, timestamptz) to anon, authenticated;
grant execute on function public.is_valid_period(tstzrange) to anon, authenticated;
grant execute on function public.booking_transition_allowed(public.booking_status, public.booking_status, public.pickup_type) to anon, authenticated;

-- Server code (service role) may call everything, including create_booking_hold
-- and release_expired_holds, which clients can't.
grant execute on all functions in schema public to service_role;

-- Future functions are not executable by clients unless granted explicitly.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
