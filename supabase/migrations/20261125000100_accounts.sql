-- Accounts: guests (anonymous sessions) can later sign up or sign in and see the
-- bookings they made as a guest.
--
-- Supabase's own approach (link an identity to the anonymous user) needs a two-step
-- email + password verification and doesn't cover signing in to an EXISTING account.
-- Instead, an account with a VERIFIED email claims the guest bookings made with that
-- same contact email. Only bookings owned by anonymous users (or nobody) move, so a
-- booking already in someone's account can never be taken.

create function public.claim_guest_bookings() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  claimed integer;
begin
  select u.email into v_email
    from auth.users u
   where u.id = v_uid
     and not coalesce(u.is_anonymous, false)
     and u.email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;

  update public.bookings b
     set user_id = v_uid
   where lower(b.contact_email) = lower(v_email)
     and (
       b.user_id is null
       or b.user_id in (select u.id from auth.users u where u.is_anonymous)
     );
  get diagnostics claimed = row_count;
  return claimed;
end;
$$;

revoke execute on function public.claim_guest_bookings() from public, anon;
grant execute on function public.claim_guest_bookings() to authenticated, service_role;
