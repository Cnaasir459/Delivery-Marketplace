-- Re-notify open offers when a dasher transitions from offline to online.
-- Retry offers whose previous push attempt had no registered device or failed.
create or replace function public.set_dasher_availability(requested_online boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dasher_id uuid;
  v_was_online boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  if not exists (
    select 1 from public.profiles p
    join public.dasher_applications da on da.user_id = p.id
    where p.id = auth.uid() and p.role = 'dasher'
      and p.is_active = true and da.application_status = 'approved'
  ) then raise exception 'An active, approved dasher account is required'; end if;

  select dp.id, dp.is_online into v_dasher_id, v_was_online
  from public.dasher_profiles dp where dp.user_id = auth.uid() for update;
  if v_dasher_id is null then raise exception 'Dasher profile not found'; end if;

  update public.dasher_profiles set is_online = requested_online where id = v_dasher_id;

  if requested_online and not coalesce(v_was_online, false) then
    insert into public.notifications (user_id, title, body, data)
    select auth.uid(), 'New delivery available',
      'A customer order is ready for pickup. Open Deliveries to accept it.',
      jsonb_build_object('type','delivery_offer','delivery_id',d.id,'order_id',d.order_id,'url','/(dasher)/deliveries')
    from public.deliveries d
    where d.status = 'offered' and d.dasher_id is null
      and not exists (
        select 1 from public.notifications n
        join public.push_notification_attempts pa on pa.notification_id=n.id
        where n.user_id=auth.uid()
          and n.data->>'type'='delivery_offer'
          and n.data->>'delivery_id'=d.id::text
          and pa.status in ('processing','sent')
      );
  end if;

  return requested_online;
end;
$$;
revoke all on function public.set_dasher_availability(boolean) from public, anon;
grant execute on function public.set_dasher_availability(boolean) to authenticated;
