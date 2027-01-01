-- Preserve the pre-SomaliDash schema while freeing names required by the
-- repository's current application schema. PostgreSQL updates foreign keys and
-- dependent view references automatically when tables/types are renamed.
do $$
begin
  if to_regclass('public.categories') is not null
     and to_regclass('public.legacy_categories') is null then
    alter table public.categories rename to legacy_categories;
  end if;
  if to_regclass('public.orders') is not null
     and to_regclass('public.legacy_orders') is null then
    alter table public.orders rename to legacy_orders;
  end if;
  if exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
             where n.nspname='public' and t.typname='order_status' and t.typtype='e')
     and not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
                     where n.nspname='public' and t.typname='legacy_order_status') then
    alter type public.order_status rename to legacy_order_status;
  end if;
  if exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
             where n.nspname='public' and t.typname='payment_status' and t.typtype='e')
     and not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
                     where n.nspname='public' and t.typname='legacy_payment_status') then
    alter type public.payment_status rename to legacy_payment_status;
  end if;
end;
$$;

comment on table public.legacy_categories is
  'Archived legacy SomaliDash category table; retained with its original rows and foreign-key dependencies.';
comment on table public.legacy_orders is
  'Archived legacy SomaliDash orders table; retained with its original rows, foreign keys, and dependent views.';
