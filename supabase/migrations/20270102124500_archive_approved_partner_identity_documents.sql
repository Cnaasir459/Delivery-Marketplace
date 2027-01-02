-- Retain approved partner identity evidence independently of Auth/profile rows.
-- original_user_id intentionally has no FK so account deletion cannot cascade this archive.
create table if not exists public.identity_verifications (
  id uuid primary key default gen_random_uuid(),
  original_user_id uuid not null,
  role text not null check (role in ('dasher', 'merchant')),
  display_name text not null default '',
  email text,
  phone text,
  business_name text,
  application_status text,
  verification_status text not null default 'approved',
  source_application_id uuid,
  approved_at timestamptz,
  approved_by uuid,
  document_paths text[] not null default '{}',
  archived_at timestamptz not null default now(),
  archived_reason text not null default 'account_deletion',
  constraint identity_verifications_user_role_key unique (original_user_id, role)
);

create index if not exists identity_verifications_display_name_lower_idx
  on public.identity_verifications (lower(display_name));
create index if not exists identity_verifications_email_lower_idx
  on public.identity_verifications (lower(email))
  where email is not null;
create index if not exists identity_verifications_phone_idx
  on public.identity_verifications (phone)
  where phone is not null;
create index if not exists identity_verifications_archived_at_idx
  on public.identity_verifications (archived_at desc);

alter table public.identity_verifications enable row level security;
revoke all on table public.identity_verifications from anon, authenticated;
grant select on table public.identity_verifications to authenticated;
grant all on table public.identity_verifications to service_role;

drop policy if exists identity_verifications_admin_read on public.identity_verifications;
create policy identity_verifications_admin_read
  on public.identity_verifications
  for select
  to authenticated
  using ((select public.is_admin()));

comment on table public.identity_verifications is
  'Restricted archive of approved dasher/merchant identity verification metadata and private Storage object paths. Not linked by FK to Auth so it survives account deletion.';
comment on column public.identity_verifications.document_paths is
  'Private identity-documents bucket object paths. Never store signed URLs or document bytes in this table.';
