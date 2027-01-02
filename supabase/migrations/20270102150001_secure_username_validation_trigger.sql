-- Ensure the username validation trigger can call the private normalizer
-- when a client updates its own profile row.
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
revoke all on function private.validate_profile_username() from public, anon, authenticated;
