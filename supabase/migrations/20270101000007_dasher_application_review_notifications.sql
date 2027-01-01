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
as $$
declare
  caller uuid := auth.uid();
  application_exists boolean;
  app_data jsonb;
  profile_name text;
  profile_email text;
begin
  if caller is null or not public.is_admin() then
    raise exception 'Administrator authorization required';
  end if;
  if application_type not in ('merchant', 'dasher') then
    raise exception 'Invalid application type';
  end if;
  if next_status not in ('approved', 'rejected', 'under_review', 'pending', 'suspended') then
    raise exception 'Invalid application status';
  end if;

  if application_type = 'merchant' then
    select application_data into app_data
    from public.merchant_applications where user_id = target_user for update;
  else
    select application_data into app_data
    from public.dasher_applications where user_id = target_user for update;
  end if;
  application_exists := found;
  if not application_exists then
    raise exception 'Application not found';
  end if;

  select full_name, email into profile_name, profile_email
  from public.profiles where id = target_user;

  if application_type = 'merchant' then
    update public.merchant_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = case when next_status = 'rejected' then reason else null end,
        updated_at = now()
    where user_id = target_user;
  else
    update public.dasher_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = case when next_status = 'rejected' then reason else null end,
        updated_at = now()
    where user_id = target_user;
  end if;

  if next_status = 'approved' then
    update public.profiles set role = application_type::public.app_role, is_active = true
    where id = target_user;

    update public.account_statuses set status = 'active', reason = null, updated_by = caller, updated_at = now()
    where user_id = target_user;

    if application_type = 'dasher' then
      insert into public.dasher_profiles (user_id, verification_status, phone, vehicle_type)
      values (
        target_user,
        'approved',
        app_data->>'phone',
        app_data->>'vehicle_type'
      )
      on conflict (user_id) do update set
        verification_status = 'approved',
        phone = coalesce(excluded.phone, public.dasher_profiles.phone),
        vehicle_type = coalesce(excluded.vehicle_type, public.dasher_profiles.vehicle_type);
    else
      if nullif(trim(coalesce(app_data->>'business_name','')), '') is null then
        raise exception 'Merchant application is missing business_name';
      end if;
      insert into public.merchant_profiles (user_id, business_name, verification_status, phone, email)
      values (
        target_user,
        trim(app_data->>'business_name'),
        'approved',
        app_data->>'phone',
        profile_email
      )
      on conflict (user_id) do update set
        business_name = excluded.business_name,
        verification_status = 'approved',
        phone = coalesce(excluded.phone, public.merchant_profiles.phone),
        email = coalesce(excluded.email, public.merchant_profiles.email);
    end if;
  elsif next_status = 'suspended' then
    update public.profiles set is_active = false where id = target_user;
    update public.account_statuses
    set status = 'suspended', reason = coalesce(reason, 'Application suspended'),
        updated_by = caller, updated_at = now()
    where user_id = target_user;
  end if;

  insert into public.notifications (user_id, title, body, data)
  values (
    target_user,
    case
      when next_status = 'approved' then 'Application approved'
      when next_status = 'rejected' then 'Application not approved'
      else 'Application status updated'
    end,
    case
      when next_status = 'approved' then 'Your ' || application_type || ' application has been approved.'
      when next_status = 'rejected' then coalesce(reason, 'Your ' || application_type || ' application was not approved.')
      else 'Your ' || application_type || ' application is now ' || next_status::text || '.'
    end,
    jsonb_build_object(
      'application_type', application_type,
      'status', next_status,
      'reviewed_by', caller,
      'reviewed_at', now()
    )
  );

  insert into public.admin_audit_logs (admin_user_id, action, target_user_id, target_resource, details)
  values (
    caller,
    'application_review',
    target_user,
    application_type,
    jsonb_build_object('status', next_status, 'reason', reason)
  );
end;
$$;

revoke all on function public.review_application(text, uuid, public.application_status, text) from public, anon;
grant execute on function public.review_application(text, uuid, public.application_status, text) to authenticated;
