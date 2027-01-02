-- Keep the low-level order constructor private. Customers must use the
-- validated demo-order wrapper, which enforces the service area and test-order flag.
revoke execute on function public.create_customer_order(uuid, jsonb, text, text, text, text, double precision, double precision, text)
  from public, anon, authenticated;
grant execute on function public.create_customer_order(uuid, jsonb, text, text, text, text, double precision, double precision, text)
  to service_role;

grant execute on function public.create_demo_order(jsonb, text, text, text, text, double precision, double precision, text)
  to authenticated, service_role;
revoke execute on function public.create_demo_order(jsonb, text, text, text, text, double precision, double precision, text)
  from public, anon;

-- The Edge Function authenticates the administrator, then uses its service-role
-- client to deactivate a profile. Recognize the verified service-role JWT here.
create or replace function public.protect_profile_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and not public.is_admin()
     and coalesce(auth.jwt()->>'role', '') <> 'service_role' then
    raise exception 'Only administrators may change role or account activity';
  end if;
  return new;
end;
$function$;
