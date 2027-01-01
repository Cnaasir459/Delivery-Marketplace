create table if not exists public.delivery_pins (
  delivery_id uuid primary key references public.deliveries(id) on delete cascade,
  pin text not null check (pin ~ '^[0-9]{6}$')
);

alter table public.delivery_pins enable row level security;

drop policy if exists "delivery_pin_customer_read" on public.delivery_pins;
create policy "delivery_pin_customer_read" on public.delivery_pins
for select using (
  exists (
    select 1
    from public.deliveries d
    join public.orders o on o.id = d.order_id
    where d.id = delivery_id and o.customer_id = auth.uid()
  )
);

create or replace function public.create_delivery_pin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.delivery_pins (delivery_id, pin)
  values (
    new.id,
    lpad((floor(random() * 1000000))::integer::text, 6, '0')
  )
  on conflict (delivery_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_delivery_pin on public.deliveries;
create trigger create_delivery_pin after insert on public.deliveries
for each row execute function public.create_delivery_pin();

insert into public.delivery_pins (delivery_id, pin)
select d.id, lpad((floor(random() * 1000000))::integer::text, 6, '0')
from public.deliveries d
left join public.delivery_pins p on p.delivery_id = d.id
where p.delivery_id is null;

create or replace function public.transition_order_status(
  target_order_id uuid,
  next_status public.order_status
)
returns public.orders language plpgsql security definer set search_path = public as $$
declare
  target public.orders%rowtype;
  caller_role public.app_role;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into target from public.orders where id = target_order_id;
  if target.id is null then
    raise exception 'Order not found';
  end if;

  select role into caller_role from public.profiles where id = auth.uid();

  if caller_role = 'admin' then
    null;
  elsif caller_role = 'customer' and target.customer_id = auth.uid()
    and target.status = 'pending' and next_status = 'cancelled' then
    null;
  elsif caller_role = 'merchant' and public.owns_store(target.store_id) then
    if not (
      (target.status = 'pending' and next_status = 'confirmed')
      or (target.status = 'confirmed' and next_status = 'preparing')
      or (target.status = 'preparing' and next_status = 'ready')
    ) then
      raise exception 'Invalid merchant order transition';
    end if;
  else
    raise exception 'Not authorized to change this order';
  end if;

  update public.orders set status = next_status, updated_at = now()
  where id = target_order_id
  returning * into target;
  return target;
end;
$$;

create or replace function public.transition_delivery_status(
  target_delivery_id uuid,
  next_status public.delivery_status,
  customer_pin text default null
)
returns public.deliveries language plpgsql security definer set search_path = public as $$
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

  select d.* into target from public.deliveries d where d.id = target_delivery_id;
  if target.id is null then
    raise exception 'Delivery not found';
  end if;
  select o.* into target_order from public.orders o where o.id = target.order_id;
  select role into caller_role from public.profiles where id = auth.uid();
  select d.id into caller_dasher from public.dasher_profiles d
    where d.user_id = auth.uid();
  select d.id into assigned_dasher from public.dasher_profiles d
    where d.id = target.dasher_id and d.user_id = auth.uid();

  if caller_role = 'admin' then
    null;
  elsif caller_role = 'merchant' and public.owns_store(target_order.store_id)
    and target.status = 'unassigned' and next_status = 'offered' then
    null;
  elsif caller_role = 'dasher' and caller_dasher is not null then
    if not exists (
      select 1
      from public.dasher_applications
      where user_id = auth.uid()
        and application_status = 'approved'
    ) then
      raise exception 'Approved dasher application required';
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
  returning * into target;
  return target;
end;
$$;

grant execute on function public.transition_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.transition_delivery_status(uuid, public.delivery_status, text) to authenticated;
