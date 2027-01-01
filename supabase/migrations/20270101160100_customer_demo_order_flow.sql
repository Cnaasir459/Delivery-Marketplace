-- Temporary demo merchant and secure customer-to-dasher order flow.
-- Remove the demo after testing with:
--   delete from public.orders where store_id = '00000000-0000-4000-8000-000000000501';
--   delete from public.stores where id = '00000000-0000-4000-8000-000000000501';

do $$
declare
  v_admin uuid;
begin
  select id into v_admin from public.profiles where role = 'admin' order by created_at limit 1;
  if v_admin is null then
    raise exception 'An admin profile is required to seed the temporary demo merchant';
  end if;

  alter table public.stores disable trigger protect_store_status;
  insert into public.stores (
    id, owner_id, category_id, name, description, phone, address, city, region,
    status, is_open, delivery_fee, minimum_order
  ) values (
    '00000000-0000-4000-8000-000000000501', v_admin, 'food',
    'SomaliDash Demo Kitchen',
    'TEMPORARY TEST MERCHANT — sample menu for testing customer orders and dasher delivery.',
    '0610000000', 'Maka Al Mukarama Road, Hodan', 'Mogadishu', 'Banaadir',
    'approved', true, 1.25, 0
  )
  on conflict (id) do update set
    name = excluded.name, description = excluded.description,
    address = excluded.address, city = excluded.city, region = excluded.region,
    status = 'approved', is_open = true,
    delivery_fee = excluded.delivery_fee, minimum_order = excluded.minimum_order;
  alter table public.stores enable trigger protect_store_status;
end $$;

insert into public.menu_items (id, store_id, category_id, name, name_so, description, price, is_available, sort_order)
values
  ('00000000-0000-4000-8000-000000000511', '00000000-0000-4000-8000-000000000501', 'food', 'Bariis Iskukaris', 'Bariis Iskukaris', 'Somali spiced rice served with tender meat and vegetables.', 6.50, true, 1),
  ('00000000-0000-4000-8000-000000000512', '00000000-0000-4000-8000-000000000501', 'food', 'Chicken Suqaar', 'Suqaar Digaag', 'Pan-cooked chicken with onions, peppers and Somali spices.', 5.75, true, 2),
  ('00000000-0000-4000-8000-000000000513', '00000000-0000-4000-8000-000000000501', 'food', 'Canjeero', 'Canjeero', 'Fresh Somali canjeero served with a side of honey.', 2.50, true, 3)
on conflict (id) do update set
  name = excluded.name, name_so = excluded.name_so, description = excluded.description,
  price = excluded.price, is_available = true, sort_order = excluded.sort_order;

create or replace function public.is_approved_active_dasher()
returns boolean language sql stable security definer set search_path = ''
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
  );
$$;

revoke all on function public.is_approved_active_dasher() from public, anon;
grant execute on function public.is_approved_active_dasher() to authenticated;

drop policy if exists "deliveries_approved_dasher_available_read" on public.deliveries;
create policy "deliveries_approved_dasher_available_read"
on public.deliveries for select to authenticated
using (status = 'offered' and dasher_id is null and public.is_approved_active_dasher());

create or replace function public.dasher_can_view_order(target_order_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $
  select public.is_approved_active_dasher()
    and exists (
      select 1 from public.deliveries d
      where d.order_id = target_order_id
        and (
          (d.status = 'offered' and d.dasher_id is null)
          or exists (
            select 1 from public.dasher_profiles dp
            where dp.id = d.dasher_id and dp.user_id = auth.uid()
          )
        )
    );
$;

revoke all on function public.dasher_can_view_order(uuid) from public, anon;
grant execute on function public.dasher_can_view_order(uuid) to authenticated;

drop policy if exists "orders_approved_dasher_read" on public.orders;
create policy "orders_approved_dasher_read"
on public.orders for select to authenticated
using (public.dasher_can_view_order(id));

drop policy if exists "order_items_approved_dasher_read" on public.order_items;
create policy "order_items_approved_dasher_read"
on public.order_items for select to authenticated
using (public.dasher_can_view_order(order_id));

create or replace function public.create_customer_order(
  p_store_id uuid,
  p_items jsonb,
  p_delivery_address text,
  p_delivery_city text,
  p_delivery_town text default null,
  p_delivery_region text default null,
  p_delivery_latitude double precision default null,
  p_delivery_longitude double precision default null,
  p_customer_note text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_store public.stores%rowtype;
  v_order public.orders%rowtype;
  v_delivery public.deliveries%rowtype;
  v_item record;
  v_subtotal numeric(12,2) := 0;
  v_item_count integer := 0;
  v_requested_count integer := 0;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select * into v_profile from public.profiles where id = v_uid;
  if v_profile.id is null or v_profile.role <> 'customer' or not v_profile.is_active then
    raise exception 'An active customer account is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then
    raise exception 'Add between 1 and 20 menu items';
  end if;
  if nullif(trim(coalesce(p_delivery_address, '')), '') is null
     or nullif(trim(coalesce(p_delivery_city, '')), '') is null then
    raise exception 'A delivery address and city are required';
  end if;
  select * into v_store from public.stores
  where id = p_store_id and status = 'approved' and is_open = true;
  if v_store.id is null then raise exception 'This store is not currently accepting orders'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) x
    where coalesce((x->>'quantity')::integer, 0) < 1
       or coalesce((x->>'quantity')::integer, 0) > 20
       or nullif(x->>'menu_item_id', '') is null
  ) then raise exception 'Each item needs a valid menu item and quantity'; end if;

  select count(distinct (x->>'menu_item_id')::uuid) into v_requested_count
  from jsonb_array_elements(p_items) x;

  for v_item in
    select mi.id, mi.name, mi.price, sum((x->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) x
    join public.menu_items mi on mi.id = (x->>'menu_item_id')::uuid
      and mi.store_id = p_store_id and mi.is_available = true
    group by mi.id, mi.name, mi.price
  loop
    v_item_count := v_item_count + 1;
    v_subtotal := v_subtotal + (v_item.price * v_item.quantity);
  end loop;
  if v_item_count <> v_requested_count then
    raise exception 'One or more menu items are unavailable or belong to another store';
  end if;
  if v_subtotal < v_store.minimum_order then raise exception 'The order does not meet this store minimum'; end if;

  insert into public.orders (
    order_number, customer_id, store_id, status, fulfillment_type,
    delivery_address, delivery_city, delivery_region, delivery_town,
    delivery_latitude, delivery_longitude, subtotal, delivery_fee,
    service_fee, tax, tip, discount, total, customer_note
  ) values (
    'SD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    v_uid, p_store_id, 'pending', 'delivery',
    trim(p_delivery_address), trim(p_delivery_city),
    nullif(trim(coalesce(p_delivery_region, '')), ''),
    nullif(trim(coalesce(p_delivery_town, '')), ''),
    p_delivery_latitude, p_delivery_longitude, v_subtotal,
    v_store.delivery_fee, 0, 0, 0, 0, v_subtotal + v_store.delivery_fee,
    nullif(trim(coalesce(p_customer_note, '')), '')
  ) returning * into v_order;

  insert into public.order_items (order_id, menu_item_id, name, unit_price, quantity)
  select v_order.id, mi.id, mi.name, mi.price, sum((x->>'quantity')::integer)::integer
  from jsonb_array_elements(p_items) x
  join public.menu_items mi on mi.id = (x->>'menu_item_id')::uuid
    and mi.store_id = p_store_id and mi.is_available = true
  group by mi.id, mi.name, mi.price;

  insert into public.deliveries (
    order_id, status, pickup_address, dropoff_address,
    pickup_latitude, pickup_longitude, dropoff_latitude, dropoff_longitude
  ) values (
    v_order.id, 'offered', v_store.address, trim(p_delivery_address),
    v_store.latitude, v_store.longitude, p_delivery_latitude, p_delivery_longitude
  ) returning * into v_delivery;

  return jsonb_build_object(
    'order_id', v_order.id, 'order_number', v_order.order_number,
    'delivery_id', v_delivery.id, 'status', v_order.status,
    'delivery_status', v_delivery.status, 'subtotal', v_order.subtotal,
    'delivery_fee', v_order.delivery_fee, 'total', v_order.total
  );
end;
$$;

revoke all on function public.create_customer_order(uuid, jsonb, text, text, text, text, double precision, double precision, text) from public, anon;
grant execute on function public.create_customer_order(uuid, jsonb, text, text, text, text, double precision, double precision, text) to authenticated;
