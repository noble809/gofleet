-- Customers see their refund: the reference + email lookup (guests) also returns it.
-- Signed-in customers and the guest's own session read it from bookings under RLS.
-- The return type changes, so the function is recreated with the same grants.

drop function public.find_booking(text, text);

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
  branch_timezone text,
  refund_status public.refund_status,
  refunded_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select b.reference, b.status, lower(b.period), upper(b.period), b.pickup_type,
         b.total_price, b.currency, b.locale, c.make, c.model, c.category, br.name, br.timezone,
         b.refund_status, b.refunded_at
  from public.bookings b
  join public.cars c on c.id = b.car_id
  join public.branches br on br.id = b.branch_id
  where b.reference = upper(trim(p_reference))
    and lower(b.contact_email) = lower(trim(p_email));
$$;

revoke execute on function public.find_booking(text, text) from public;
grant execute on function public.find_booking(text, text) to anon, authenticated;
