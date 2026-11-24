-- Refunds when staff cancel a paid booking, and no orphaned PaymentIntents.
--
-- TODO(open-question #6): refund policy. Simplest option for now: when staff cancel a
-- paid booking, the customer gets a FULL refund through Stripe. Customers can't cancel
-- online yet.
--
-- A paid booking can only be cancelled by the cancel-booking Edge Function, which marks
-- the refund as due in the same update and then refunds through Stripe. So no paid
-- booking is ever cancelled without its refund being recorded as due or done.

create type public.refund_status as enum ('due', 'refunded');

alter table public.bookings
  add column refund_status public.refund_status,
  add column stripe_refund_id text unique,
  add column refunded_at timestamptz,
  add constraint bookings_refund_only_when_paid_and_cancelled
    check (refund_status is null or (status = 'cancelled' and paid_at is not null)),
  add constraint bookings_refunded_is_recorded
    check (refund_status is distinct from 'refunded' or (stripe_refund_id is not null and refunded_at is not null));

-- Same rules as before, plus: browsers can't cancel a paid booking (no refund would happen).
create or replace function public.guard_booking_update() returns trigger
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

  if client and new.status = 'cancelled' and old.status <> 'cancelled' and old.paid_at is not null then
    raise exception 'Paid bookings are cancelled with a refund, by the cancel-booking function' using errcode = '42501';
  end if;

  if new.licence_status is distinct from old.licence_status then
    new.licence_checked_by := auth.uid();
    new.licence_checked_at := now();
  end if;
  return new;
end;
$$;

-- Called by cancel-booking (service role) after it has checked the caller's session.
-- Cancels the booking (the trigger checks the move) and marks a paid one's refund as
-- due. Already cancelled: changes nothing and reports the refund state, so calling it
-- again is how a failed refund is retried.
create function public.staff_cancel_booking(p_booking_id uuid, p_staff_id uuid)
returns table (refund_due boolean, paid boolean, payment_intent_id text)
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
begin
  if not exists (select 1 from public.profiles p where p.id = p_staff_id and p.role in ('staff', 'admin')) then
    raise exception 'Only staff can cancel bookings' using errcode = '42501';
  end if;

  select * into b from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;

  if b.status <> 'cancelled' then
    update public.bookings
       set status = 'cancelled',
           cancelled_reason = 'staff',
           refund_status = case when b.paid_at is not null then 'due'::public.refund_status end
     where id = p_booking_id
    returning * into b;
  end if;

  return query select coalesce(b.refund_status = 'due', false), b.paid_at is not null, b.stripe_payment_intent_id;
end;
$$;
revoke execute on function public.staff_cancel_booking(uuid, uuid) from public, anon, authenticated;
grant execute on function public.staff_cancel_booking(uuid, uuid) to service_role;

-- After Stripe accepted the refund.
create function public.mark_booking_refunded(p_booking_id uuid, p_refund_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings
     set refund_status = 'refunded', stripe_refund_id = p_refund_id, refunded_at = now()
   where id = p_booking_id
     and refund_status = 'due';
  return found;
end;
$$;
revoke execute on function public.mark_booking_refunded(uuid, text) from public, anon, authenticated;
grant execute on function public.mark_booking_refunded(uuid, text) to service_role;

-- A customer changing their booking replaces their own pending hold; now it also returns
-- the replaced holds' PaymentIntents, so create-checkout can cancel them at Stripe.
drop function public.release_own_holds(uuid, uuid);
create function public.release_own_holds(p_car_id uuid, p_user_id uuid) returns setof text
language sql security definer set search_path = '' as $$
  with released as (
    update public.bookings
       set status = 'cancelled', cancelled_reason = 'replaced'
     where car_id = p_car_id
       and user_id = p_user_id
       and status = 'pending'
    returning stripe_payment_intent_id
  )
  select stripe_payment_intent_id from released where stripe_payment_intent_id is not null;
$$;
revoke execute on function public.release_own_holds(uuid, uuid) from public, anon, authenticated;
grant execute on function public.release_own_holds(uuid, uuid) to service_role;
