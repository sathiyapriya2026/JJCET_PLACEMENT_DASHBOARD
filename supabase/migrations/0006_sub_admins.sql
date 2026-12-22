-- Sub admins: admins who can do everything except add sub admins and read the audit log.
-- A sub admin is a profile with role = 'admin' and is_super = false. The existing admin(s) become main admins.
alter table public.profiles add column if not exists is_super boolean not null default false;
update public.profiles set is_super = true where role = 'admin';

create or replace function public.current_is_super() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(is_super, false) from public.profiles where id = auth.uid() $$;

-- Only the server (service role) changes profiles. Without this, a sub admin could edit profiles
-- straight through the API and promote themselves.
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_read on public.profiles for select to authenticated
  using (public.current_role_name() = 'admin');

-- The audit log is for main admins only.
drop policy if exists audit_admin_read on public.audit_log;
create policy audit_super_read on public.audit_log for select to authenticated
  using (public.current_is_super());
