-- Enforce uploaded identity files for every active partner capability.
-- Existing approved partner accounts without files must complete identity review again.

create or replace function public.is_approved_active_dasher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.dasher_profiles dp on dp.user_id = p.id
    join public.dasher_applications da on da.user_id = p.id
    where p.id = auth.uid()
      and p.role = 'dasher'
      and p.is_active = true
      and da.application_status = 'approved'
      and da.application_data->'identity_documents'->>'front_path' like p.id::text || '/dasher/%'
      and da.application_data->'identity_documents'->>'back_path' like p.id::text || '/dasher/%'
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'identity-documents'
          and o.name = da.application_data->'identity_documents'->>'front_path'
      )
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'identity-documents'
          and o.name = da.application_data->'identity_documents'->>'back_path'
      )
  );
$$;

grant execute on function public.is_approved_active_dasher() to authenticated;

create or replace function public.is_approved_active_merchant()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.merchant_applications ma on ma.user_id = p.id
    where p.id = auth.uid()
      and p.role = 'merchant'
      and p.is_active = true
      and ma.application_status = 'approved'
      and ma.application_data->'identity_documents'->>'front_path' like p.id::text || '/merchant/%'
      and ma.application_data->'identity_documents'->>'back_path' like p.id::text || '/merchant/%'
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'identity-documents'
          and o.name = ma.application_data->'identity_documents'->>'front_path'
      )
      and exists (
        select 1 from storage.objects o
        where o.bucket_id = 'identity-documents'
          and o.name = ma.application_data->'identity_documents'->>'back_path'
      )
  );
$$;

grant execute on function public.is_approved_active_merchant() to authenticated;

create or replace function public.submit_role_application(
  requested_role text,
  application_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  document_type text;
  front_path text;
  back_path text;
  stored_documents integer;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;
  if requested_role not in ('merchant', 'dasher') then
    raise exception 'Only merchant or dasher applications may be submitted';
  end if;
  if application_data is null or jsonb_typeof(application_data) <> 'object' then
    raise exception 'Application details are required';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = caller
      and p.role = requested_role::public.app_role
      and p.is_active = true
  ) then
    raise exception 'An active account for this application role is required';
  end if;

  document_type := application_data->'identity_documents'->>'type';
  front_path := application_data->'identity_documents'->>'front_path';
  back_path := application_data->'identity_documents'->>'back_path';

  if document_type not in ('national_id', 'passport')
     or nullif(front_path, '') is null
     or nullif(back_path, '') is null
     or front_path = back_path then
    raise exception 'Upload both the front and back of your national ID or passport before submitting';
  end if;

  if front_path not like caller::text || '/' || requested_role || '/%'
     or back_path not like caller::text || '/' || requested_role || '/%' then
    raise exception 'Identity document paths are not valid for this account';
  end if;

  select count(distinct o.name)
  into stored_documents
  from storage.objects o
  where o.bucket_id = 'identity-documents'
    and o.name in (front_path, back_path);

  if stored_documents <> 2 then
    raise exception 'Both identity images must be uploaded successfully before submitting';
  end if;

  if requested_role = 'merchant' then
    if nullif(trim(coalesce(application_data->>'business_name', '')), '') is null
       or nullif(trim(coalesce(application_data->>'address', '')), '') is null then
      raise exception 'Business name and business address are required';
    end if;

    insert into public.merchant_applications (user_id, application_data)
    values (caller, application_data)
    on conflict (user_id) do update set
      application_status = case
        when public.merchant_applications.application_status in ('rejected', 'suspended')
          or not exists (
            select 1 from storage.objects o
            where o.bucket_id = 'identity-documents'
              and o.name = public.merchant_applications.application_data->'identity_documents'->>'front_path'
          )
          or not exists (
            select 1 from storage.objects o
            where o.bucket_id = 'identity-documents'
              and o.name = public.merchant_applications.application_data->'identity_documents'->>'back_path'
          )
          then 'pending'
        else public.merchant_applications.application_status
      end,
      application_data = excluded.application_data,
      rejection_reason = null,
      updated_at = now();
  else
    if nullif(trim(coalesce(application_data->>'phone', '')), '') is null
       or nullif(trim(coalesce(application_data->>'vehicle_type', '')), '') is null then
      raise exception 'Phone number and delivery method are required';
    end if;

    insert into public.dasher_applications (user_id, application_data)
    values (caller, application_data)
    on conflict (user_id) do update set
      application_status = case
        when public.dasher_applications.application_status in ('rejected', 'suspended')
          or not exists (
            select 1 from storage.objects o
            where o.bucket_id = 'identity-documents'
              and o.name = public.dasher_applications.application_data->'identity_documents'->>'front_path'
          )
          or not exists (
            select 1 from storage.objects o
            where o.bucket_id = 'identity-documents'
              and o.name = public.dasher_applications.application_data->'identity_documents'->>'back_path'
          )
          then 'pending'
        else public.dasher_applications.application_status
      end,
      application_data = excluded.application_data,
      rejection_reason = null,
      updated_at = now();
  end if;
end;
$$;

create or replace function public.set_dasher_availability(requested_online boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dasher_id uuid;
  v_was_online boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_approved_active_dasher() then
    raise exception 'An approved dasher account with verified identity documents is required';
  end if;

  select dp.id, dp.is_online into v_dasher_id, v_was_online
  from public.dasher_profiles dp
  where dp.user_id = auth.uid()
  for update;

  if v_dasher_id is null then
    raise exception 'Dasher profile not found';
  end if;

  update public.dasher_profiles
  set is_online = requested_online
  where id = v_dasher_id;

  if requested_online and not coalesce(v_was_online, false) then
    insert into public.notifications (user_id, title, body, data)
    select auth.uid(), 'New delivery available',
      'A customer order is ready for pickup. Open Deliveries to accept it.',
      jsonb_build_object('type','delivery_offer','delivery_id',d.id,'order_id',d.order_id,'url','/(dasher)/deliveries')
    from public.deliveries d
    where d.status = 'offered'
      and d.dasher_id is null
      and not exists (
        select 1
        from public.notifications n
        join public.push_notification_attempts pa on pa.notification_id = n.id
        where n.user_id = auth.uid()
          and n.data->>'type' = 'delivery_offer'
          and n.data->>'delivery_id' = d.id::text
          and pa.status in ('processing','sent')
      );
  end if;

  return requested_online;
end;
$$;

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
  select p.id, 'New delivery available',
    'A customer order is ready for pickup. Open Deliveries to accept it.',
    jsonb_build_object('type','delivery_offer','delivery_id',new.id,'order_id',new.order_id,'url','/(dasher)/deliveries')
  from public.profiles p
  join public.dasher_profiles dp on dp.user_id = p.id
  join public.dasher_applications da on da.user_id = p.id
  where p.role = 'dasher'
    and p.is_active = true
    and da.application_status = 'approved'
    and dp.is_online = true
    and da.application_data->'identity_documents'->>'front_path' like p.id::text || '/dasher/%'
    and da.application_data->'identity_documents'->>'back_path' like p.id::text || '/dasher/%'
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = da.application_data->'identity_documents'->>'front_path'
    )
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = da.application_data->'identity_documents'->>'back_path'
    );

  return new;
end;
$$;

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
  join public.merchant_applications ma on ma.user_id = p.id
  where s.id = new.store_id
    and p.role = 'merchant'
    and p.is_active = true
    and ma.application_status = 'approved'
    and ma.application_data->'identity_documents'->>'front_path' like p.id::text || '/merchant/%'
    and ma.application_data->'identity_documents'->>'back_path' like p.id::text || '/merchant/%'
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = ma.application_data->'identity_documents'->>'front_path'
    )
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = ma.application_data->'identity_documents'->>'back_path'
    );

  if merchant_user_id is not null then
    insert into public.notifications (user_id, title, body, data)
    values (
      merchant_user_id,
      'New order received',
      'A customer placed a new order.',
      jsonb_build_object('type','new_order','order_id',new.id,'url','/(merchant)/orders')
    );
  end if;

  return new;
end;
$$;

create or replace function public.create_merchant_store(p_business_city text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  merchant_profile public.profiles%rowtype;
  merchant_application public.merchant_applications%rowtype;
  store_id uuid;
  store_name text;
  store_address text;
  store_city text;
  front_path text;
  back_path text;
  stored_documents integer;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;

  select p.* into merchant_profile
  from public.profiles p
  where p.id = caller and p.role = 'merchant' and p.is_active = true;

  if merchant_profile.id is null then
    raise exception 'An active merchant account is required';
  end if;

  select a.* into merchant_application
  from public.merchant_applications a
  where a.user_id = caller
  for update;

  if merchant_application.user_id is null
     or merchant_application.application_status <> 'approved' then
    raise exception 'An approved merchant application is required before creating a store';
  end if;

  front_path := merchant_application.application_data->'identity_documents'->>'front_path';
  back_path := merchant_application.application_data->'identity_documents'->>'back_path';

  select count(distinct o.name)
  into stored_documents
  from storage.objects o
  where o.bucket_id = 'identity-documents'
    and o.name in (front_path, back_path);

  if stored_documents <> 2 then
    raise exception 'Complete identity verification before creating a store';
  end if;

  store_name := nullif(trim(coalesce(merchant_application.application_data->>'business_name', '')), '');
  store_address := nullif(trim(coalesce(merchant_application.application_data->>'address', '')), '');
  store_city := case lower(trim(coalesce(p_business_city, '')))
    when 'mogadishu' then 'Mogadishu'
    when 'afgooye' then 'Afgoye'
    when 'afgoye' then 'Afgoye'
    when 'wanlaweyn' then 'Wanlaweyn'
    when 'walaweyn' then 'Wanlaweyn'
    else null
  end;

  if store_name is null or store_address is null then
    raise exception 'Your approved application is missing the business name or address. Update the application before creating the store';
  end if;
  if store_city is null then
    raise exception 'Choose Mogadishu, Afgoye, or Wanlaweyn as the store city';
  end if;

  select s.id into store_id
  from public.stores s
  where s.owner_id = caller
  order by s.created_at asc
  limit 1
  for update;

  if store_id is null then
    insert into public.stores (
      owner_id, name, phone, email, address, city, status,
      is_open, delivery_fee, minimum_order
    ) values (
      caller,
      store_name,
      merchant_profile.phone,
      merchant_profile.email,
      store_address,
      store_city,
      'approved'::public.store_status,
      false,
      2.00,
      5.00
    )
    returning id into store_id;
  end if;

  update public.merchant_applications
  set merchant_id = store_id,
      application_data = application_data || jsonb_build_object('business_city', store_city),
      updated_at = now()
  where user_id = caller;

  return jsonb_build_object('store_id', store_id, 'city', store_city);
end;
$$;

create or replace function public.transition_delivery_status(
  target_delivery_id uuid,
  next_status public.delivery_status,
  customer_pin text default null
)
returns public.deliveries
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.deliveries%rowtype;
  target_order public.orders%rowtype;
  caller_role public.app_role;
  assigned_dasher uuid;
  caller_dasher uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select d.* into target
  from public.deliveries d
  where d.id = target_delivery_id
  for update;

  if target.id is null then
    raise exception 'Delivery not found';
  end if;

  select o.* into target_order from public.orders o where o.id = target.order_id;
  select p.role into caller_role from public.profiles p where p.id = auth.uid();
  select d.id into caller_dasher from public.dasher_profiles d where d.user_id = auth.uid();
  select d.id into assigned_dasher
  from public.dasher_profiles d
  where d.id = target.dasher_id and d.user_id = auth.uid();

  if caller_role = 'admin' then
    null;
  elsif caller_role = 'merchant' and public.owns_store(target_order.store_id)
    and target.status = 'unassigned' and next_status = 'offered' then
    null;
  elsif caller_role = 'dasher' and caller_dasher is not null then
    if not public.is_approved_active_dasher() then
      raise exception 'Approved dasher account with verified identity documents required';
    end if;

    if not (
      (target.status = 'offered' and (target.dasher_id is null or target.dasher_id = caller_dasher) and next_status = 'accepted')
      or (target.status = 'accepted' and next_status = 'traveling_to_pickup')
      or (target.status = 'traveling_to_pickup' and next_status = 'arrived_at_pickup')
      or (target.status = 'arrived_at_pickup' and next_status = 'picked_up')
      or (target.status = 'picked_up' and next_status = 'traveling_to_customer')
      or (target.status = 'traveling_to_customer' and next_status = 'delivered')
    ) then
      raise exception 'Invalid dasher delivery transition';
    end if;

    if target.status <> 'offered' and assigned_dasher is null then
      raise exception 'This delivery is assigned to another dasher';
    end if;

    if next_status = 'delivered' then
      if customer_pin is null or not exists (
        select 1 from public.delivery_pins
        where delivery_id = target_delivery_id and pin = customer_pin
      ) then
        raise exception 'Invalid customer delivery PIN';
      end if;
    end if;
  else
    raise exception 'Not authorized to change this delivery';
  end if;

  update public.deliveries
  set
    dasher_id = case
      when target.status = 'offered' and next_status = 'accepted' then caller_dasher
      else dasher_id
    end,
    status = next_status,
    accepted_at = case when next_status = 'accepted' then now() else accepted_at end,
    picked_up_at = case when next_status = 'picked_up' then now() else picked_up_at end,
    delivered_at = case when next_status = 'delivered' then now() else delivered_at end,
    updated_at = now()
  where id = target_delivery_id
    and status = target.status
  returning * into target;

  if target.id is null then
    raise exception 'Delivery was updated by another request; refresh and try again';
  end if;

  return target;
end;
$$;

drop policy if exists stores_owner_insert on public.stores;
create policy stores_owner_insert
on public.stores
for insert
to authenticated
with check (
  owner_id = auth.uid()
  and status = 'pending'::public.store_status
  and public.is_approved_active_merchant()
);

-- Accounts approved under the old, incomplete workflow must re-submit their ID
-- and be reviewed again before they can go online or accept delivery offers.
update public.dasher_profiles dp
set is_online = false
from public.dasher_applications da
where da.user_id = dp.user_id
  and da.application_status = 'approved'
  and (
    not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = da.application_data->'identity_documents'->>'front_path'
    )
    or not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'identity-documents'
        and o.name = da.application_data->'identity_documents'->>'back_path'
    )
  );
