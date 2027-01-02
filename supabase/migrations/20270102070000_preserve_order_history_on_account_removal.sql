-- Removed accounts retain their profile row as the stable owner key for
-- orders and ledger history. These helpers ensure a removed account cannot
-- continue using a still-unexpired JWT for privileged app actions.

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active = true
  );
$$;

revoke all on function public.is_active_user() from public;
grant execute on function public.is_active_user() to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.is_active = true
  );
$$;

create or replace function public.owns_store(store uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user()
    and exists (
      select 1
      from public.stores s
      where s.id = store
        and (
          s.owner_id = auth.uid()
          or exists (
            select 1
            from public.store_members sm
            where sm.store_id = s.id
              and sm.user_id = auth.uid()
          )
        )
    );
$$;

drop policy if exists orders_customer_create on public.orders;
create policy orders_customer_create
on public.orders
for insert
to authenticated
with check (
  customer_id = auth.uid()
  and status = 'pending'::public.order_status
  and public.is_active_user()
  and exists (
    select 1
    from public.stores s
    where s.id = orders.store_id
      and s.status = 'approved'::public.store_status
  )
);

drop policy if exists profiles_update_own_safe on public.profiles;
create policy profiles_update_own_safe
on public.profiles
for update
to authenticated
using (id = auth.uid() and public.is_active_user())
with check (id = auth.uid() and public.is_active_user());
