-- Backfill Auth accounts created before the new profile trigger existed.
-- Public customers are immediately usable. Dasher and merchant accounts keep
-- their selected role but receive a pending application; approval is separate.
insert into public.profiles (id, role, full_name, email, phone)
select
  u.id,
  case
    when lower(coalesce(u.raw_user_meta_data->>'requested_role','customer')) in ('customer','dasher','merchant')
      then lower(coalesce(u.raw_user_meta_data->>'requested_role','customer'))::public.app_role
    else 'customer'::public.app_role
  end,
  coalesce(u.raw_user_meta_data->>'full_name',''),
  u.email,
  coalesce(u.phone,u.raw_user_meta_data->>'phone')
from auth.users u
on conflict (id) do nothing;

insert into public.account_statuses (user_id)
select u.id from auth.users u
on conflict (user_id) do nothing;

insert into public.dasher_applications (user_id, application_status, application_data)
select u.id, 'pending', coalesce(u.raw_user_meta_data->'application_data','{}'::jsonb)
from auth.users u
where lower(coalesce(u.raw_user_meta_data->>'requested_role','')) = 'dasher'
on conflict (user_id) do nothing;

insert into public.merchant_applications (user_id, application_status, application_data)
select u.id, 'pending', coalesce(u.raw_user_meta_data->'application_data','{}'::jsonb)
from auth.users u
where lower(coalesce(u.raw_user_meta_data->>'requested_role','')) = 'merchant'
on conflict (user_id) do nothing;

-- Prevent applicants from self-approving their merchant/dasher profiles.
drop policy if exists "merchant_profile_own" on public.merchant_profiles;
create policy "merchant_profile_read_own" on public.merchant_profiles
for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "dasher_profile_own" on public.dasher_profiles;
create policy "dasher_profile_read_own" on public.dasher_profiles
for select using (user_id = auth.uid() or public.is_admin());

create or replace function public.protect_verification_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.verification_status <> 'pending' then
        raise exception 'Only administrators may create an approved verification status';
      end if;
      if tg_table_name = 'dasher_profiles' then
        new.is_online := false;
      end if;
    elsif new.verification_status is distinct from old.verification_status then
      raise exception 'Only administrators may change verification status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_merchant_verification_status on public.merchant_profiles;
create trigger protect_merchant_verification_status
before insert or update on public.merchant_profiles
for each row execute function public.protect_verification_status();

drop trigger if exists protect_dasher_verification_status on public.dasher_profiles;
create trigger protect_dasher_verification_status
before insert or update on public.dasher_profiles
for each row execute function public.protect_verification_status();

-- Store owners may create pending stores only after their merchant application
-- is approved. Store approval itself remains an administrator-only operation.
drop policy if exists "stores_owner_manage" on public.stores;
drop policy if exists "stores_owner_read" on public.stores;
drop policy if exists "stores_owner_insert" on public.stores;
drop policy if exists "stores_owner_update" on public.stores;
drop policy if exists "stores_admin_delete" on public.stores;

create policy "stores_owner_read" on public.stores
for select using (owner_id = auth.uid() or public.is_admin());

create policy "stores_owner_insert" on public.stores
for insert with check (
  owner_id = auth.uid()
  and status = 'pending'
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'merchant' and p.is_active
  )
  and exists (
    select 1 from public.merchant_applications a
    where a.user_id = auth.uid() and a.application_status = 'approved'
  )
);

create policy "stores_owner_update" on public.stores
for update using (owner_id = auth.uid() or public.is_admin())
with check (owner_id = auth.uid() or public.is_admin());

create policy "stores_admin_delete" on public.stores
for delete using (public.is_admin());

create or replace function public.protect_store_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' and new.status <> 'pending' then
      raise exception 'New stores must remain pending until administrator approval';
    elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
      raise exception 'Only administrators may change store status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_store_status on public.stores;
create trigger protect_store_status
before insert or update on public.stores
for each row execute function public.protect_store_status();

-- Order state and delivery state must move through the validated RPC functions,
-- not arbitrary direct table updates from mobile clients.
drop policy if exists "orders_store_update" on public.orders;
drop policy if exists "deliveries_dasher_update" on public.deliveries;

drop policy if exists "orders_customer_create" on public.orders;
create policy "orders_customer_create" on public.orders
for insert with check (
  customer_id = auth.uid()
  and status = 'pending'
  and exists (select 1 from public.stores s where s.id = store_id and s.status = 'approved')
);

drop policy if exists "order_items_customer_create" on public.order_items;
create policy "order_items_customer_create" on public.order_items
for insert with check (
  exists (
    select 1
    from public.orders o
    join public.menu_items mi on mi.id = menu_item_id
    where o.id = order_id
      and o.customer_id = auth.uid()
      and mi.store_id = o.store_id
      and mi.is_available
      and mi.price = unit_price
  )
);

-- RLS-safe legacy views: they remain available as database objects, but must
-- inherit caller permissions and underlying table policies.
alter view public.active_orders_view set (security_invoker = true);
alter view public.city_stats_view set (security_invoker = true);
alter view public.driver_active_orders_view set (security_invoker = true);
alter view public.merchant_active_orders_view set (security_invoker = true);

-- spatial_ref_sys is extension-managed reference data. Preserve public reads,
-- but prevent API roles from writing to it.
alter table public.spatial_ref_sys enable row level security;
drop policy if exists spatial_ref_sys_read on public.spatial_ref_sys;
create policy spatial_ref_sys_read on public.spatial_ref_sys
for select using (true);

-- Narrow execution of privileged workflow functions to signed-in users.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.create_delivery_pin() from public, anon, authenticated;
revoke all on function public.protect_profile_sensitive_fields() from public, anon, authenticated;
revoke all on function public.protect_verification_status() from public, anon, authenticated;
revoke all on function public.protect_store_status() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.owns_store(uuid) from public, anon;
grant execute on function public.owns_store(uuid) to authenticated;

revoke all on function public.submit_role_application(text, jsonb) from public, anon;
grant execute on function public.submit_role_application(text, jsonb) to authenticated;
revoke all on function public.review_application(text, uuid, public.application_status, text) from public, anon;
grant execute on function public.review_application(text, uuid, public.application_status, text) to authenticated;
revoke all on function public.transition_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.transition_order_status(uuid, public.order_status) to authenticated;
revoke all on function public.transition_delivery_status(uuid, public.delivery_status, text) from public, anon;
grant execute on function public.transition_delivery_status(uuid, public.delivery_status, text) to authenticated;
