-- Stripe webhook bookkeeping: processed event ids, so a redelivered event is a no-op.
-- Server only (service role); clients can't see or touch it.

create table public.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- The webhook and create-checkout look bookings up by PaymentIntent.
create index bookings_payment_intent_idx on public.bookings (stripe_payment_intent_id);

-- A customer who changes their booking (back from the payment step) replaces their
-- own pending hold on that car instead of colliding with it. Server only.
create function public.release_own_holds(p_car_id uuid, p_user_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  released integer;
begin
  update public.bookings
     set status = 'cancelled', cancelled_reason = 'replaced'
   where car_id = p_car_id
     and user_id = p_user_id
     and status = 'pending';
  get diagnostics released = row_count;
  return released;
end;
$$;
revoke execute on function public.release_own_holds(uuid, uuid) from public, anon, authenticated;
grant execute on function public.release_own_holds(uuid, uuid) to service_role;
