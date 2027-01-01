create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('customer', 'merchant', 'dasher', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.store_status as enum ('pending', 'approved', 'suspended');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready', 'accepted', 'picked_up', 'delivered', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.delivery_status as enum ('unassigned', 'offered', 'accepted', 'picked_up', 'delivered', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'processing', 'paid', 'failed', 'refunded');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'customer',
  full_name text not null default '',
  email text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.merchant_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  verification_status text not null default 'pending',
  phone text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.dasher_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  verification_status text not null default 'pending',
  phone text,
  vehicle_type text,
  vehicle_plate text,
  is_online boolean not null default false,
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  name text not null,
  name_so text,
  icon text,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  category_id text references public.categories(id),
  name text not null,
  description text,
  phone text,
  email text,
  address text not null,
  city text not null,
  region text,
  latitude double precision,
  longitude double precision,
  status public.store_status not null default 'pending',
  is_open boolean not null default false,
  delivery_fee numeric(12,2) not null default 0,
  minimum_order numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_members (
  store_id uuid references public.stores(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text not null default 'manager',
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id text references public.categories(id),
  name text not null,
  name_so text,
  description text,
  image_url text,
  price numeric(12,2) not null check (price >= 0),
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  address text not null,
  apartment text,
  city text not null,
  region text,
  town text,
  latitude double precision,
  longitude double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.profiles(id),
  store_id uuid not null references public.stores(id),
  address_id uuid references public.customer_addresses(id),
  status public.order_status not null default 'pending',
  fulfillment_type text not null default 'delivery',
  delivery_address text,
  delivery_city text,
  delivery_region text,
  delivery_town text,
  delivery_latitude double precision,
  delivery_longitude double precision,
  subtotal numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) not null default 0,
  service_fee numeric(12,2) not null default 0,
  tax numeric(12,2) not null default 0,
  tip numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id),
  name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  options jsonb not null default '{}'::jsonb,
  note text
);

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  dasher_id uuid references public.dasher_profiles(id),
  status public.delivery_status not null default 'unassigned',
  pickup_address text,
  dropoff_address text,
  pickup_latitude double precision,
  pickup_longitude double precision,
  dropoff_latitude double precision,
  dropoff_longitude double precision,
  offered_at timestamptz,
  accepted_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  proof_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dasher_locations (
  dasher_id uuid primary key references public.dasher_profiles(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  heading double precision,
  speed double precision,
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null,
  provider_reference text,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'USD',
  status public.payment_status not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  recipient_type text not null check (recipient_type in ('merchant', 'dasher')),
  recipient_id uuid not null,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending',
  provider_reference text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists set_stores_updated_at on public.stores;
create trigger set_stores_updated_at before update on public.stores for each row execute function public.set_updated_at();
drop trigger if exists set_menu_items_updated_at on public.menu_items;
create trigger set_menu_items_updated_at before update on public.menu_items for each row execute function public.set_updated_at();
drop trigger if exists set_orders_updated_at on public.orders;
create trigger set_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
drop trigger if exists set_deliveries_updated_at on public.deliveries;
create trigger set_deliveries_updated_at before update on public.deliveries for each row execute function public.set_updated_at();
drop trigger if exists set_payments_updated_at on public.payments;
create trigger set_payments_updated_at before update on public.payments for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.owns_store(store uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.stores s
    where s.id = store and (s.owner_id = auth.uid() or exists (
      select 1 from public.store_members sm where sm.store_id = s.id and sm.user_id = auth.uid()
    ))
  );
$$;

alter table public.profiles enable row level security;
alter table public.merchant_profiles enable row level security;
alter table public.dasher_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.menu_items enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.deliveries enable row level security;
alter table public.dasher_locations enable row level security;
alter table public.payments enable row level security;
alter table public.payouts enable row level security;
alter table public.notifications enable row level security;

create policy "profiles_read_own" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "categories_public_read" on public.categories for select using (is_active);
create policy "stores_public_read" on public.stores for select using (status = 'approved');
create policy "stores_owner_manage" on public.stores for all using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "store_members_manage" on public.store_members for all using (public.owns_store(store_id) or public.is_admin()) with check (public.owns_store(store_id) or public.is_admin());
create policy "menu_public_read" on public.menu_items for select using (exists (select 1 from public.stores s where s.id = store_id and s.status = 'approved'));
create policy "menu_owner_manage" on public.menu_items for all using (public.owns_store(store_id) or public.is_admin()) with check (public.owns_store(store_id) or public.is_admin());
create policy "merchant_profile_own" on public.merchant_profiles for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "dasher_profile_own" on public.dasher_profiles for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "addresses_own" on public.customer_addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "orders_customer_read" on public.orders for select using (customer_id = auth.uid() or public.owns_store(store_id) or public.is_admin());
create policy "orders_customer_create" on public.orders for insert with check (customer_id = auth.uid());
create policy "orders_store_update" on public.orders for update using (customer_id = auth.uid() or public.owns_store(store_id) or public.is_admin());
create policy "order_items_customer_store" on public.order_items for select using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.owns_store(o.store_id) or public.is_admin())));
create policy "order_items_customer_create" on public.order_items for insert with check (exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy "deliveries_visible" on public.deliveries for select using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.owns_store(o.store_id) or public.is_admin())) or exists (select 1 from public.dasher_profiles d where d.id = dasher_id and d.user_id = auth.uid()));
create policy "deliveries_dasher_update" on public.deliveries for update using (exists (select 1 from public.dasher_profiles d where d.id = dasher_id and d.user_id = auth.uid()) or public.is_admin());
create policy "dasher_locations_own" on public.dasher_locations for all using (exists (select 1 from public.dasher_profiles d where d.id = dasher_id and d.user_id = auth.uid()) or public.is_admin()) with check (exists (select 1 from public.dasher_profiles d where d.id = dasher_id and d.user_id = auth.uid()) or public.is_admin());
create policy "payments_visible" on public.payments for select using (exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.owns_store(o.store_id) or public.is_admin())));
create policy "payouts_visible" on public.payouts for select using (public.is_admin());
create policy "notifications_own" on public.notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());

do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.deliveries;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.dasher_locations;
exception when duplicate_object then null;
end $$;

insert into public.categories (id, name, name_so, icon, sort_order) values
  ('food', 'Food & Restaurants', 'Cunto & Makhaayado', 'utensils', 1),
  ('grocery', 'Grocery & Supermarkets', 'Raashinka', 'bag', 2),
  ('electronics', 'Electronics & Phones', 'Elektaroonig & Taleefanno', 'phone', 3),
  ('fashion', 'Fashion & Clothing', 'Dharka', 'tag', 4),
  ('pharmacy', 'Pharmacy & Health', 'Farmashi & Caafimaad', 'shield', 5),
  ('beauty', 'Beauty & Personal Care', 'Is qurxin', 'star', 6),
  ('home', 'Home & Kitchen', 'Guriga & Jikada', 'home', 7),
  ('general', 'General Stores', 'Dukaanno Guud', 'bag', 8),
  ('courier', 'Parcel & Courier Services', 'Xirmo & Adeegga Dirista', 'scooter', 9),
  ('books', 'Books & Stationery', 'Buugaag & Qalabka Dugsiga', 'book', 10),
  ('automotive', 'Automotive & Spare Parts', 'Baabuur & Qaybaha', 'car', 11),
  ('hardware', 'Hardware & Building Materials', 'Qalabka & Dhismaha', 'tool', 12)
on conflict (id) do update set name = excluded.name, name_so = excluded.name_so, icon = excluded.icon, sort_order = excluded.sort_order;
