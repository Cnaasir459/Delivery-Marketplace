insert into public.profiles (id, role, full_name, email)
select
  id,
  'admin',
  coalesce(raw_user_meta_data->>'full_name', 'Admin'),
  email
from auth.users
where id = 'e2f15174-6915-44a1-8c6b-2b004013d941'
  and email = 'cabdinaasir0244@gmail.com'
on conflict (id) do update
set
  role = 'admin',
  email = excluded.email;
