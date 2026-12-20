-- Newer Supabase projects do not auto-grant table privileges to API roles.
-- RLS policies still decide which rows each signed-in user can touch.
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on public.departments, public.profiles, public.audit_log to authenticated;
grant all on public.departments, public.profiles, public.audit_log to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

grant execute on function public.current_role_name(), public.current_department() to authenticated, service_role;
