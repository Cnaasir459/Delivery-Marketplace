-- Adds normalized, case-insensitive usernames and enforces valid Auth sessions
-- across every public table that already has RLS enabled.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

alter table public.profiles add column if not exists username text;

create or replace function private.normalize_username(p_username text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(lower(btrim(p_username)), '');
$$;

create or replace function private.validate_profile_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.username := private.normalize_username(new.username);
  if new.username is not null and (
    length(new.username) < 3
    or length(new.username) > 24
    or new.username !~ '^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Username must be 3–24 characters, start and end with a letter or number, and contain only letters, numbers, dots or underscores.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_validate_username on public.profiles;
create trigger profiles_validate_username
before insert or update of username on public.profiles
for each row execute function private.validate_profile_username();

create unique index if not exists profiles_username_unique_ci
  on public.profiles (lower(username))
  where username is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'customer'));
begin
  if requested_role not in ('customer', 'dasher', 'merchant') then
    raise exception 'Invalid public registration role';
  end if;

  insert into public.profiles (id, full_name, email, phone, role, username)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    requested_role::public.app_role,
    new.raw_user_meta_data->>'username'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone;

  insert into public.account_statuses (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create or replace function private.is_current_session_valid()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid;
begin
  if v_user_id is null then return false; end if;
  begin
    v_session_id := nullif(auth.jwt()->>'session_id', '')::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  if v_session_id is null then return false; end if;

  return exists (
    select 1 from auth.sessions s
    where s.id = v_session_id
      and s.user_id = v_user_id
      and (s.not_after is null or s.not_after > now())
  );
end;
$$;

revoke all on function private.normalize_username(text) from public, anon, authenticated;
revoke all on function private.validate_profile_username() from public, anon, authenticated;
revoke all on function private.is_current_session_valid() from public, anon;
grant execute on function private.is_current_session_valid() to authenticated;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_current_session_valid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active = true
    );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_current_session_valid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.is_active = true
    );
$$;

do $$
declare r record;
begin
  for r in
    select n.nspname as schema_name, c.relname as table_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relrowsecurity = true
  loop
    execute format(
      'create policy %I on %I.%I as restrictive for all to authenticated using ((select private.is_current_session_valid())) with check ((select private.is_current_session_valid()))',
      'require_valid_auth_session', r.schema_name, r.table_name
    );
  end loop;
end;
$$;
