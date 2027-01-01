-- Grant the initial administrator role only to the configured, exact email.
-- This migration runs before role-hardening triggers are installed.
update public.profiles p
set role = 'admin'
from auth.users u
where u.id = p.id
  and lower(u.email) = lower('abdinaasir74@gmail.com');
