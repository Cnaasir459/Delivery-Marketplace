-- Public registration: customers are immediate customers; merchant/dasher accounts
-- keep their requested role but remain pending until an administrator approves them.
-- This trigger must run only on INSERT. Running it on Auth UPDATE could reset an
-- already-approved application to pending during email confirmation or profile updates.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'customer'));
  application_data jsonb := coalesce(new.raw_user_meta_data->'application_data', '{}'::jsonb);
begin
  if requested_role not in ('customer', 'dasher', 'merchant') then
    raise exception 'Invalid public registration role';
  end if;

  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    requested_role::public.app_role
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone;

  insert into public.account_statuses (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  if requested_role = 'dasher' then
    insert into public.dasher_applications (user_id, application_status, application_data)
    values (new.id, 'pending', application_data)
    on conflict (user_id) do nothing;
  elsif requested_role = 'merchant' then
    insert into public.merchant_applications (user_id, application_status, application_data)
    values (new.id, 'pending', application_data)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;
