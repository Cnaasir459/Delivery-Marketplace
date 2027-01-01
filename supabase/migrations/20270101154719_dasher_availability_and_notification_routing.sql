-- Persist dasher availability and route notifications to the correct role.
-- A device push token belongs to the currently signed-in account on that device.

create or replace function public.set_dasher_availability(requested_online boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dasher_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.profiles p
    join public.dasher_applications da on da.user_id = p.id
    where p.id = auth.uid()
      and p.role = 'dasher'
      and p.is_active = true
      and da.application_status = 'approved'
  ) then
    raise exception 'An active, approved dasher account is required';
  end if;

  select dp.id into v_dasher_id
  from public.dasher_profiles dp
  where dp.user_id = auth.uid()
  for update;

  if v_dasher_id is null then
    raise exception 'Dasher profile not found';
  end if;

  update public.dasher_profiles
  set is_online = requested_online
  where id = v_dasher_id;

  return requested_online;
end;
$$;

revoke all on function public.set_dasher_availability(boolean) from public, anon;
grant execute on function public.set_dasher_availability(boolean) to authenticated;

-- The demo store is owned by an admin account. Do not send merchant-app
-- notifications to admins; only actual merchant accounts own merchant alerts.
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
  join public.profiles p on p.id = s.owner_id
  where s.id = new.store_id
    and p.role = 'merchant'
    and p.is_active = true;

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

-- Send delivery-offer notifications only to approved dashers who are online.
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
    and da.application_status = 'approved'
    and dp.is_online = true;

  return new;
end;
$$;

revoke all on function public.notify_dashers_new_delivery() from public, anon, authenticated;

-- One Expo push token represents one currently signed-in account on this device.
-- Transfer the token when an account changes so old accounts do not keep receiving it.
with ranked_tokens as (
  select id,
    row_number() over (
      partition by expo_push_token
      order by updated_at desc, created_at desc
    ) as row_number
  from public.push_device_tokens
)
delete from public.push_device_tokens
where id in (select id from ranked_tokens where row_number > 1);

create unique index if not exists push_device_tokens_token_unique
  on public.push_device_tokens (expo_push_token);

create or replace function public.register_push_device_token(
  p_expo_push_token text,
  p_platform text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_platform not in ('ios', 'android') then
    raise exception 'Unsupported device platform';
  end if;

  if p_expo_push_token is null
     or length(p_expo_push_token) < 20
     or length(p_expo_push_token) > 512
     or p_expo_push_token not like 'Expo%PushToken[%]%' then
    raise exception 'Invalid Expo push token';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active = true
  ) then
    raise exception 'An active account is required';
  end if;

  delete from public.push_device_tokens
  where expo_push_token = p_expo_push_token;

  insert into public.push_device_tokens (
    user_id, expo_push_token, platform, updated_at
  ) values (
    auth.uid(), p_expo_push_token, p_platform, now()
  );
end;
$$;

revoke all on function public.register_push_device_token(text, text) from public, anon;
grant execute on function public.register_push_device_token(text, text) to authenticated;

-- Remove a duplicate legacy PIN trigger; keep deliveries_create_pin.
drop trigger if exists create_delivery_pin on public.deliveries;
