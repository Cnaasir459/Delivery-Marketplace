create or replace function public.review_application(
  application_type text,
  target_user uuid,
  next_status public.application_status,
  reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  caller uuid := auth.uid();
  application_exists boolean;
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
    select exists (
      select 1 from public.merchant_applications where user_id = target_user
    ) into application_exists;
  else
    select exists (
      select 1 from public.dasher_applications where user_id = target_user
    ) into application_exists;
  end if;
  if not application_exists then
    raise exception 'Application not found';
  end if;

  if application_type = 'merchant' then
    update public.merchant_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = reason,
        updated_at = now()
    where user_id = target_user;
  else
    update public.dasher_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = reason,
        updated_at = now()
    where user_id = target_user;
  end if;

  if next_status = 'approved' then
    update public.profiles set role = application_type::public.app_role where id = target_user;
    if application_type = 'dasher' then
      insert into public.dasher_profiles (user_id, verification_status)
      values (target_user, 'approved')
      on conflict (user_id) do update set verification_status = 'approved';
    end if;
  elsif next_status = 'suspended' then
    update public.profiles set is_active = false where id = target_user;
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

grant execute on function public.review_application(text, uuid, public.application_status, text) to authenticated;
