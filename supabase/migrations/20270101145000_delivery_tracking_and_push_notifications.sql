-- Delivery PIN generation, live tracking access, and notification fan-out.
-- Push tokens are per user/device. Only the owning authenticated user can manage them.

create table if not exists public.push_device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

alter table public.push_device_tokens enable row level security;
grant select, insert, update, delete on public.push_device_tokens to authenticated;

drop policy if exists push_tokens_select_own on public.push_device_tokens;
create policy push_tokens_select_own on public.push_device_tokens
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists push_tokens_insert_own on public.push_device_tokens;
create policy push_tokens_insert_own on public.push_device_tokens
for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists push_tokens_update_own on public.push_device_tokens;
create policy push_tokens_update_own on public.push_device_tokens
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists push_tokens_delete_own on public.push_device_tokens;
create policy push_tokens_delete_own on public.push_device_tokens
for delete to authenticated using (user_id = (select auth.uid()));

-- Customers may read only the live location of a dasher assigned to their own
-- non-terminal delivery. The existing dasher_locations_own policy remains intact.
drop policy if exists customers_read_assigned_dasher_location on public.dasher_locations;
create policy customers_read_assigned_dasher_location on public.dasher_locations
for select to authenticated
using (
  exists (
    select 1
    from public.deliveries d
    join public.orders o on o.id = d.order_id
    where d.dasher_id = dasher_locations.dasher_id
      and o.customer_id = (select auth.uid())
      and d.status in (
        'accepted', 'traveling_to_pickup', 'arrived_at_pickup',
        'picked_up', 'traveling_to_customer'
      )
  )
);

-- Create a six-digit delivery verification PIN for every new delivery.
create or replace function public.create_delivery_pin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_pin text;
begin
  generated_pin := lpad(
    mod(
      (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint),
      1000000
    )::text,
    6,
    '0'
  );

  insert into public.delivery_pins (delivery_id, pin)
  values (new.id, generated_pin)
  on conflict (delivery_id) do nothing;

  return new;
end;
$$;

revoke all on function public.create_delivery_pin() from public, anon, authenticated;

drop trigger if exists deliveries_create_pin on public.deliveries;
create trigger deliveries_create_pin
after insert on public.deliveries
for each row execute function public.create_delivery_pin();

-- Backfill any deliveries that were created before PIN generation was installed.
insert into public.delivery_pins (delivery_id, pin)
select d.id,
  lpad(
    mod(
      (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint),
      1000000
    )::text,
    6,
    '0'
  )
from public.deliveries d
where not exists (
  select 1 from public.delivery_pins p where p.delivery_id = d.id
)
on conflict (delivery_id) do nothing;

-- Notify the merchant when a new customer order is created.
create or replace function public.notify_merchant_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  merchant_user_id uuid;
begin
  select s.owner_id into merchant_user_id
  from public.stores s
  where s.id = new.store_id;

  if merchant_user_id is not null then
    insert into public.notifications (user_id, title, body, data)
    values (
      merchant_user_id,
      'New order received',
      'A customer placed a new order.',
      jsonb_build_object(
        'type', 'new_order',
        'order_id', new.id,
        'url', '/(merchant)/orders'
      )
    );
  end if;
  return new;
end;
$$;

revoke all on function public.notify_merchant_new_order() from public, anon, authenticated;
drop trigger if exists orders_notify_merchant on public.orders;
create trigger orders_notify_merchant
after insert on public.orders
for each row execute function public.notify_merchant_new_order();

-- Notify approved active dashers as soon as an order becomes available.
create or replace function public.notify_dashers_new_delivery()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'offered' or new.dasher_id is not null then
    return new;
  end if;

  insert into public.notifications (user_id, title, body, data)
  select p.id,
    'New delivery available',
    'A customer order is ready for pickup. Open Deliveries to accept it.',
    jsonb_build_object(
      'type', 'delivery_offer',
      'delivery_id', new.id,
      'order_id', new.order_id,
      'url', '/(dasher)/deliveries'
    )
  from public.profiles p
  join public.dasher_profiles dp on dp.user_id = p.id
  join public.dasher_applications da on da.user_id = p.id
  where p.role = 'dasher'
    and p.is_active = true
    and da.application_status = 'approved';

  return new;
end;
$$;

revoke all on function public.notify_dashers_new_delivery() from public, anon, authenticated;
drop trigger if exists deliveries_notify_dashers on public.deliveries;
create trigger deliveries_notify_dashers
after insert on public.deliveries
for each row execute function public.notify_dashers_new_delivery();

-- Notify the customer when their delivery advances through its lifecycle.
create or replace function public.notify_customer_delivery_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  customer_user_id uuid;
  message_text text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select o.customer_id into customer_user_id
  from public.orders o
  where o.id = new.order_id;

  if customer_user_id is null then
    return new;
  end if;

  message_text := case new.status::text
    when 'accepted' then 'A dasher accepted your delivery.'
    when 'traveling_to_pickup' then 'Your dasher is heading to the store.'
    when 'arrived_at_pickup' then 'Your dasher has arrived at the store.'
    when 'picked_up' then 'Your order has been picked up.'
    when 'traveling_to_customer' then 'Your order is on the way.'
    when 'delivered' then 'Your order has been delivered.'
    when 'cancelled' then 'Your delivery was cancelled.'
    else 'Your delivery status has been updated.'
  end;

  insert into public.notifications (user_id, title, body, data)
  values (
    customer_user_id,
    'Delivery update',
    message_text,
    jsonb_build_object(
      'type', 'delivery_status',
      'delivery_id', new.id,
      'order_id', new.order_id,
      'url', '/(customer)/order/' || new.order_id::text
    )
  );

  return new;
end;
$$;

revoke all on function public.notify_customer_delivery_status() from public, anon, authenticated;
drop trigger if exists deliveries_notify_customer_status on public.deliveries;
create trigger deliveries_notify_customer_status
after update of status on public.deliveries
for each row execute function public.notify_customer_delivery_status();
