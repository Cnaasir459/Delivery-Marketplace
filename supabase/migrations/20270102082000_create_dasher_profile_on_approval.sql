-- Keep approved Dasher applications and dasher_profiles synchronized.
-- Approval creates the operational profile; existing approved applications are backfilled
-- only when both stored identity images are present.

create or replace function public.protect_verification_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  valid_approved_application boolean := false;
begin
  if not public.is_admin() then
    if new.verification_status = 'approved' then
      select exists (
        select 1
        from public.dasher_applications a
        join public.profiles p on p.id = a.user_id and p.is_active = true
        where a.user_id = new.user_id
          and a.application_status = 'approved'
          and a.application_data->'identity_documents'->>'front_path' like new.user_id::text || '/dasher/%'
          and a.application_data->'identity_documents'->>'back_path' like new.user_id::text || '/dasher/%'
          and exists (select 1 from storage.objects o where o.bucket_id = 'identity-documents' and o.name = a.application_data->'identity_documents'->>'front_path')
          and exists (select 1 from storage.objects o where o.bucket_id = 'identity-documents' and o.name = a.application_data->'identity_documents'->>'back_path')
      ) into valid_approved_application;
      if not valid_approved_application then
        raise exception 'Only administrators may create an approved verification status';
      end if;
      new.is_online := false;
    elsif tg_op = 'INSERT' then
      if new.verification_status <> 'pending' then
        raise exception 'Only administrators may create an approved verification status';
      end if;
      new.is_online := false;
    elsif new.verification_status is distinct from old.verification_status then
      raise exception 'Only administrators may change verification status';
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.review_application(
  application_type text,
  target_user uuid,
  next_status public.application_status,
  reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  caller uuid := auth.uid();
  application_data jsonb;
  front_path text;
  back_path text;
  stored_documents integer;
begin
  if caller is null or not public.is_admin() then
    raise exception 'Administrator authorization required';
  end if;
  if next_status not in ('approved', 'rejected', 'under_review', 'pending', 'suspended') then
    raise exception 'Invalid application status';
  end if;
  if application_type not in ('merchant', 'dasher') then
    raise exception 'Invalid application type';
  end if;

  if next_status = 'approved' then
    if application_type = 'merchant' then
      select a.application_data into application_data from public.merchant_applications a where a.user_id = target_user;
    else
      select a.application_data into application_data from public.dasher_applications a where a.user_id = target_user;
    end if;
    if application_data is null then raise exception 'Application not found'; end if;

    front_path := application_data->'identity_documents'->>'front_path';
    back_path := application_data->'identity_documents'->>'back_path';
    if nullif(front_path, '') is null or nullif(back_path, '') is null or front_path = back_path then
      raise exception 'Cannot approve an application without both identity document images';
    end if;

    select count(distinct o.name) into stored_documents
    from storage.objects o
    where o.bucket_id = 'identity-documents' and o.name in (front_path, back_path);
    if stored_documents <> 2 then
      raise exception 'Cannot approve an application until both identity images are available';
    end if;
  end if;

  if application_type = 'merchant' then
    update public.merchant_applications
    set application_status = next_status, reviewed_by = caller, reviewed_at = now(),
        rejection_reason = reason, updated_at = now()
    where user_id = target_user;
    if not found then raise exception 'Merchant application not found'; end if;
  else
    update public.dasher_applications
    set application_status = next_status, reviewed_by = caller, reviewed_at = now(),
        rejection_reason = reason, updated_at = now()
    where user_id = target_user;
    if not found then raise exception 'Dasher application not found'; end if;
  end if;

  if next_status = 'approved' then
    update public.profiles set role = application_type::public.app_role, is_active = true
    where id = target_user;

    if application_type = 'dasher' then
      insert into public.dasher_profiles (
        user_id, verification_status, phone, vehicle_type, vehicle_plate, is_online
      ) values (
        target_user, 'approved',
        nullif(application_data->>'phone', ''),
        nullif(application_data->>'vehicle_type', ''),
        nullif(application_data->>'vehicle_plate', ''),
        false
      )
      on conflict (user_id) do update
      set verification_status = 'approved',
          phone = coalesce(excluded.phone, public.dasher_profiles.phone),
          vehicle_type = coalesce(excluded.vehicle_type, public.dasher_profiles.vehicle_type),
          vehicle_plate = coalesce(excluded.vehicle_plate, public.dasher_profiles.vehicle_plate),
          is_online = false;
    end if;
  elsif next_status = 'suspended' then
    update public.profiles set is_active = false where id = target_user;
    if application_type = 'dasher' then
      update public.dasher_profiles set is_online = false, verification_status = 'suspended' where user_id = target_user;
    end if;
  elsif next_status = 'rejected' and application_type = 'dasher' then
    update public.dasher_profiles set is_online = false, verification_status = 'rejected' where user_id = target_user;
  end if;

  insert into public.admin_audit_logs (admin_user_id, action, target_user_id, target_resource, details)
  values (caller, 'application_review', target_user, application_type,
    jsonb_build_object('status', next_status, 'reason', reason));
end;
$function$;

insert into public.dasher_profiles (user_id, verification_status, phone, vehicle_type, vehicle_plate, is_online)
select a.user_id, 'approved', nullif(a.application_data->>'phone',''),
       nullif(a.application_data->>'vehicle_type',''), nullif(a.application_data->>'vehicle_plate',''), false
from public.dasher_applications a
join public.profiles p on p.id = a.user_id and p.is_active = true
where a.application_status = 'approved'
  and not exists (select 1 from public.dasher_profiles dp where dp.user_id = a.user_id)
  and exists (select 1 from storage.objects o where o.bucket_id = 'identity-documents' and o.name = a.application_data->'identity_documents'->>'front_path')
  and exists (select 1 from storage.objects o where o.bucket_id = 'identity-documents' and o.name = a.application_data->'identity_documents'->>'back_path');
