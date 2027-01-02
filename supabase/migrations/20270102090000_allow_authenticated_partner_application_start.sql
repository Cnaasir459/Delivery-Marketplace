-- Allow an authenticated customer to explicitly begin a partner application.
-- This only changes the account's requested role; it never creates an approval,
-- dasher profile, merchant store, or operational permissions.
create or replace function public.start_partner_application(requested_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  caller uuid := auth.uid();
  current_role public.app_role;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;

  if requested_role not in ('dasher', 'merchant') then
    raise exception 'Only Dasher or Merchant applications can be started';
  end if;

  select p.role into current_role
  from public.profiles p
  where p.id = caller and p.is_active = true
  for update;

  if not found then
    raise exception 'An active account profile is required';
  end if;

  if current_role = 'admin' then
    raise exception 'Administrator accounts cannot apply for partner access';
  end if;

  if current_role not in ('customer', requested_role::public.app_role) then
    raise exception 'This account already has a different partner role';
  end if;

  update public.profiles
  set role = requested_role::public.app_role
  where id = caller and role = 'customer'::public.app_role;
end;
$function$;

revoke all on function public.start_partner_application(text) from public;
revoke all on function public.start_partner_application(text) from anon;
grant execute on function public.start_partner_application(text) to authenticated;
