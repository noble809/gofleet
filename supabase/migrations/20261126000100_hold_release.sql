-- Release expired payment holds on a schedule.
--
-- Every minute pg_cron runs public.run_hold_release(). When the release-holds Edge
-- Function is configured (two Vault secrets, see README), it calls it through pg_net:
-- the function cancels each expired hold's Stripe PaymentIntent first, then releases
-- the booking. Otherwise the holds are released in the database only, and a payment
-- that still arrives is refunded by the webhook.
--
-- Availability never waits for this job: an expired hold stops blocking at once
-- (is_blocking), and a new hold on the same car releases it too.

-- One hold, if it is still pending and really expired (the database clock decides).
create function public.release_hold_if_expired(p_booking_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings
     set status = 'cancelled', cancelled_reason = 'hold_expired'
   where id = p_booking_id
     and status = 'pending'
     and hold_expires_at <= now();
  return found;
end;
$$;
revoke execute on function public.release_hold_if_expired(uuid) from public, anon, authenticated;
grant execute on function public.release_hold_if_expired(uuid) to service_role;

-- The scheduled job. Returns how it ran: 'function' (Edge Function called) or 'database'.
create function public.run_hold_release() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  -- Vault and pg_net exist on Supabase; elsewhere (tests) this falls back to the database.
  if to_regclass('vault.decrypted_secrets') is not null and to_regnamespace('net') is not null then
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'gofleet_functions_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'gofleet_cron_secret';
  end if;

  if v_url is null or v_secret is null then
    perform public.release_expired_holds();
    return 'database';
  end if;

  -- Asynchronous: pg_net sends the request after this transaction commits.
  perform net.http_post(
    url := rtrim(v_url, '/') || '/release-holds',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );

  -- Safety net if the function is down or misconfigured: a hold still pending 15 minutes
  -- after it expired is released here (its PaymentIntent stays open; a late payment is refunded).
  update public.bookings
     set status = 'cancelled', cancelled_reason = 'hold_expired'
   where status = 'pending'
     and hold_expires_at <= now() - interval '15 minutes';
  return 'function';
end;
$$;
revoke execute on function public.run_hold_release() from public, anon, authenticated;
grant execute on function public.run_hold_release() to service_role;

-- Schedule it where the extensions exist (Supabase, local or hosted). Plain Postgres
-- without them (PGlite in tests/db) skips this block; holds are still released lazily.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    -- Same name on every reset: cron.schedule updates the existing job.
    perform cron.schedule('gofleet-release-holds', '* * * * *', 'select public.run_hold_release()');
  end if;
end;
$$;
