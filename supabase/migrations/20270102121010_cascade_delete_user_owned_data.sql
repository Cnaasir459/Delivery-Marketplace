alter table public.orders
  drop constraint if exists orders_customer_id_fkey1;
alter table public.orders
  add constraint orders_customer_id_fkey1
  foreign key (customer_id) references public.profiles(id) on delete cascade;

alter table public.orders
  drop constraint if exists orders_address_id_fkey;
alter table public.orders
  add constraint orders_address_id_fkey
  foreign key (address_id) references public.customer_addresses(id) on delete cascade;

alter table public.orders
  drop constraint if exists orders_store_id_fkey;
alter table public.orders
  add constraint orders_store_id_fkey
  foreign key (store_id) references public.stores(id) on delete cascade;

alter table public.order_items
  drop constraint if exists order_items_menu_item_id_fkey;
alter table public.order_items
  add constraint order_items_menu_item_id_fkey
  foreign key (menu_item_id) references public.menu_items(id) on delete set null;

alter table public.deliveries
  drop constraint if exists deliveries_dasher_id_fkey;
alter table public.deliveries
  add constraint deliveries_dasher_id_fkey
  foreign key (dasher_id) references public.dasher_profiles(id) on delete cascade;

alter table public.stores
  drop constraint if exists stores_owner_id_fkey;
alter table public.stores
  add constraint stores_owner_id_fkey
  foreign key (owner_id) references public.profiles(id) on delete cascade;

alter table public.merchant_applications
  drop constraint if exists merchant_applications_merchant_id_fkey;
alter table public.merchant_applications
  add constraint merchant_applications_merchant_id_fkey
  foreign key (merchant_id) references public.stores(id) on delete cascade;

alter table public.admin_audit_logs
  drop constraint if exists admin_audit_logs_target_user_id_fkey;
alter table public.admin_audit_logs
  add constraint admin_audit_logs_target_user_id_fkey
  foreign key (target_user_id) references auth.users(id) on delete cascade;
