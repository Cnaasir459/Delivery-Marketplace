-- Grant admin only to the explicitly configured email. No hard-coded user ID.
insert into public.profiles (id, role, full_name, email, phone)
select
  u.id,
  'admin',
  coalesce(u.raw_user_meta_data->>'full_name', 'Admin'),
  u.email,
  coalesce(u.phone, u.raw_user_meta_data->>'phone')
from auth.users u
where lower(u.email) = lower('abdinaasir74@gmail.com')
on conflict (id) do update
set role = 'admin',
    email = excluded.email;
