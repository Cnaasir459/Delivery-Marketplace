do $$ begin
  create type public.application_status as enum ('pending', 'under_review', 'approved', 'rejected', 'suspended');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.account_status as enum ('active', 'suspended', 'restricted');
exception when duplicate_object then null;
end $$;

create table if not exists public.account_statuses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status public.account_status not null default 'active',
  reason text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.dasher_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  application_status public.application_status not null default 'pending',
  application_data jsonb not null default '{}'::jsonb,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.merchant_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  merchant_id uuid references public.stores(id),
  application_status public.application_status not null default 'pending',
  application_data jsonb not null default '{}'::jsonb,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id),
  action text not null,
  target_user_id uuid references auth.users(id),
  target_resource text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    'customer'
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

drop trigger if exists protect_profile_sensitive_fields on public.profiles;
create or replace function public.protect_profile_sensitive_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) and not public.is_admin() then
    raise exception 'Only administrators may change role or account activity';
  end;
  return new;
end;
$$;
create trigger protect_profile_sensitive_fields before update on public.profiles
for each row execute function public.protect_profile_sensitive_fields();

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own_safe" on public.profiles
for update using (id = auth.uid())
with check (id = auth.uid());

create or replace function public.submit_role_application(
  requested_role text,
  application_data jsonb default '{}'::jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;
  if requested_role not in ('merchant', 'dasher') then
    raise exception 'Only merchant or dasher applications may be submitted';
  end if;
  if requested_role = 'merchant' then
    insert into public.merchant_applications (user_id, application_data)
    values (caller, application_data)
    on conflict (user_id) do update set
      application_status = case
        when public.merchant_applications.application_status in ('rejected', 'suspended') then 'pending'
        else public.merchant_applications.application_status
      end,
      application_data = excluded.application_data,
      rejection_reason = null,
      updated_at = now();
  else
    insert into public.dasher_applications (user_id, application_data)
    values (caller, application_data)
    on conflict (user_id) do update set
      application_status = case
        when public.dasher_applications.application_status in ('rejected', 'suspended') then 'pending'
        else public.dasher_applications.application_status
      end,
      application_data = excluded.application_data,
      rejection_reason = null,
      updated_at = now();
  end if;
end;
$$;

create or replace function public.review_application(
  application_type text,
  target_user uuid,
  next_status public.application_status,
  reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not public.is_admin() then
    raise exception 'Administrator authorization required';
  end if;
  if next_status not in ('approved', 'rejected', 'under_review', 'pending', 'suspended') then
    raise exception 'Invalid application status';
  end if;
  if application_type = 'merchant' then
    update public.merchant_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = reason,
        updated_at = now()
    where user_id = target_user;
  elsif application_type = 'dasher' then
    update public.dasher_applications
    set application_status = next_status,
        reviewed_by = caller,
        reviewed_at = now(),
        rejection_reason = reason,
        updated_at = now()
    where user_id = target_user;
  else
    raise exception 'Invalid application type';
  end;

  if next_status = 'approved' then
    update public.profiles set role = application_type::public.app_role where id = target_user;
  elsif next_status = 'suspended' then
    update public.profiles set is_active = false where id = target_user;
  elsif next_status = 'rejected' then
    update public.profiles set role = 'customer' where id = target_user;
  end if;

  insert into public.admin_audit_logs (admin_user_id, action, target_user_id, target_resource, details)
  values (caller, 'application_review', target_user, application_type, jsonb_build_object('status', next_status, 'reason', reason));
end;
$$;

alter table public.account_statuses enable row level security;
alter table public.dasher_applications enable row level security;
alter table public.merchant_applications enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "account_status_own" on public.account_statuses for select using (user_id = auth.uid() or public.is_admin());
create policy "dasher_application_own" on public.dasher_applications for select using (user_id = auth.uid() or public.is_admin());
create policy "merchant_application_own" on public.merchant_applications for select using (user_id = auth.uid() or public.is_admin());
create policy "audit_admin_read" on public.admin_audit_logs for select using (public.is_admin());

drop trigger if exists set_dasher_applications_updated_at on public.dasher_applications;
create trigger set_dasher_applications_updated_at before update on public.dasher_applications for each row execute function public.set_updated_at();
drop trigger if exists set_merchant_applications_updated_at on public.merchant_applications;
create trigger set_merchant_applications_updated_at before update on public.merchant_applications for each row execute function public.set_updated_at();
