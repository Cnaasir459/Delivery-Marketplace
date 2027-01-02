alter table public.payout_ledger
  drop constraint if exists payout_ledger_order_id_fkey;
alter table public.payout_ledger
  add constraint payout_ledger_order_id_fkey
  foreign key (order_id) references public.legacy_orders(id) on delete cascade;
