-- Service-only account deactivation path. The Edge Function authenticates the
-- requesting administrator; this RPC rechecks that administrator in the database.
create or replace function public.protect_profile_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not public.is_admin()
     and coalesce(current_setting('app.admin_action', true), '') <> 'true' then
    raise exception 'Only administrators may change role or account activity';
  end if;
  return new;
end;
$function$;

create or replace function public.admin_deactivate_profile(
  target_user_id uuid,
  acting_admin_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = acting_admin_id
      and p.role = 'admin'
      and p.is_active = true
  ) then
    raise exception 'An active administrator is required';
  end if;

  if target_user_id = acting_admin_id then
    raise exception 'Administrators cannot remove their own account';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = target_user_id
      and p.role <> 'admin'
  ) then
    raise exception 'Target account was not found or is protected';
  end if;

  perform set_config('app.admin_action', 'true', true);

  update public.profiles
  set is_active = false,
      full_name = 'Deleted account',
      email = null,
      phone = null,
      avatar_url = null,
      updated_at = now()
  where id = target_user_id;
end;
$function$;

revoke all on function public.admin_deactivate_profile(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_deactivate_profile(uuid, uuid) to service_role;
