-- Idempotent hardening: avoid recursive RLS evaluation between orders and deliveries.
create or replace function public.dasher_can_view_order(target_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_approved_active_dasher()
    and exists (
      select 1
      from public.deliveries d
      where d.order_id = target_order_id
        and (
          (d.status = 'offered' and d.dasher_id is null)
          or exists (
            select 1 from public.dasher_profiles dp
            where dp.id = d.dasher_id and dp.user_id = auth.uid()
          )
        )
    );
$$;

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
