-- Notify verified, online dashers when a merchant changes a delivery
-- from unassigned to offered (the previous trigger only handled INSERT).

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
    )
    and not exists (
      select 1
      from public.notifications n
      where n.user_id = p.id
        and n.data->>'type' = 'delivery_offer'
        and n.data->>'delivery_id' = new.id::text
    );

  return new;
end;
$$;

drop trigger if exists deliveries_notify_dashers_on_offer on public.deliveries;
create trigger deliveries_notify_dashers_on_offer
after update of status on public.deliveries
for each row
when (
  old.status is distinct from new.status
  and new.status = 'offered'
  and new.dasher_id is null
)
execute function public.notify_dashers_new_delivery();
