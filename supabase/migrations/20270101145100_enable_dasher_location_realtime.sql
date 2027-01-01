-- Realtime publication for live customer-facing dasher coordinates.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'dasher_locations'
     ) then
    alter publication supabase_realtime add table public.dasher_locations;
  end if;
end
$$;
