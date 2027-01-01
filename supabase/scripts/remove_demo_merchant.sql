-- TEMPORARY SomaliDash Demo Kitchen cleanup.
-- Run only after customer-to-dasher testing is complete.
-- Deletes test orders for this demo store and then removes the demo store.
-- Menu items and deliveries are removed by their declared ON DELETE CASCADE relationships.
begin;
delete from public.orders
where store_id = '00000000-0000-4000-8000-000000000501';
delete from public.stores
where id = '00000000-0000-4000-8000-000000000501';
commit;
