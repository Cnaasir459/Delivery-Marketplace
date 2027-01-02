-- Dispatch push notifications automatically from Postgres without a Dashboard webhook.
-- The Edge Function accepts only IDs of notification rows already in this database.
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_notification_attempts (
  notification_id uuid primary key references public.notifications(id) on delete cascade,
  status text not null check (status in ('processing', 'sent', 'failed', 'no_devices')),
  attempted_at timestamptz not null default now(),
  sent_at timestamptz,
  sent_count integer not null default 0,
  error_message text,
  expo_response jsonb
);

alter table public.push_notification_attempts enable row level security;
revoke all on public.push_notification_attempts from anon, authenticated;
grant all on public.push_notification_attempts to service_role;

create or replace function public.dispatch_notification_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://tdhjhovtzkitlmhqwtpz.supabase.co/functions/v1/push-notifications',
    body := jsonb_build_object('notification_id', new.id),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;

revoke all on function public.dispatch_notification_push() from public, anon, authenticated;
drop trigger if exists notifications_dispatch_push on public.notifications;
create trigger notifications_dispatch_push
after insert on public.notifications
for each row execute function public.dispatch_notification_push();

-- Enable realtime notification fallback for users with the app open.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
