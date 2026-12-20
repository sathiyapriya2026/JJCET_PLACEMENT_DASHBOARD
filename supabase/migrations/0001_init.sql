-- Phase 1: departments, profiles, audit log + row-level security

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  hod_name text,
  hod_email text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','staff','student')),
  department_id uuid references public.departments(id),
  full_name text not null default '',
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  check (role = 'admin' or department_id is not null)
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Helpers (security definer avoids recursive RLS on profiles)
create or replace function public.current_role_name() returns text
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.current_department() returns uuid
language sql stable security definer set search_path = public as
$$ select department_id from public.profiles where id = auth.uid() $$;

alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.audit_log enable row level security;

-- departments: any signed-in user reads; admin writes
create policy dept_read on public.departments for select to authenticated using (true);
create policy dept_admin_all on public.departments for all to authenticated
  using (public.current_role_name() = 'admin') with check (public.current_role_name() = 'admin');

-- profiles: own row; staff see their department; admin everything
create policy profiles_self on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_staff_dept on public.profiles for select to authenticated
  using (public.current_role_name() = 'staff' and department_id = public.current_department());
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.current_role_name() = 'admin') with check (public.current_role_name() = 'admin');

-- audit_log: admin reads; writes happen via the service role only
create policy audit_admin_read on public.audit_log for select to authenticated
  using (public.current_role_name() = 'admin');
