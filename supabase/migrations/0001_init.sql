-- 0001_init.sql: JJCET Placement Dashboard schema, row-level security and storage buckets.
-- Run once in the Supabase SQL editor (or `supabase db push`). Never edit after it is applied;
-- add a new numbered migration instead.

-- ---------- Types ----------
create type public.user_role as enum ('admin', 'staff', 'student');
create type public.student_status as enum ('active', 'placed', 'opted_out');
create type public.request_status as enum ('pending', 'approved', 'rejected');
create type public.application_status as enum ('applied', 'shortlisted', 'selected', 'rejected');
create type public.email_status as enum ('queued', 'sent', 'failed');

-- ---------- Tables ----------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9&]{2,12}$'),
  name text not null,
  hod_name text,
  hod_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  department_id uuid references public.departments (id) on delete restrict,
  full_name text not null,
  email text not null,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_staff_has_department check (role <> 'staff' or department_id is not null)
);
create index profiles_department_idx on public.profiles (department_id);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  reg_no text not null unique,
  name text not null,
  department_id uuid not null references public.departments (id) on delete restrict,
  section text,
  email text not null,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  batch_year int not null check (batch_year between 2000 and 2100),
  tenth_pct numeric(5,2) not null check (tenth_pct between 0 and 100),
  twelfth_pct numeric(5,2) check (twelfth_pct between 0 and 100),
  diploma_pct numeric(5,2) check (diploma_pct between 0 and 100),
  cgpa numeric(4,2) not null check (cgpa between 0 and 10),
  standing_arrears int not null default 0 check (standing_arrears >= 0),
  history_arrears int not null default 0 check (history_arrears >= 0),
  certifications text[] not null default '{}',
  status public.student_status not null default 'active',
  photo_path text,
  resume_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint students_twelfth_or_diploma check (twelfth_pct is not null or diploma_pct is not null)
);
create index students_department_batch_idx on public.students (department_id, batch_year);
create index students_status_idx on public.students (status);

create table public.edit_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  field text not null,
  old_value text,
  new_value text not null,
  note text,
  status public.request_status not null default 'pending',
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now()
);
-- One pending request per field per student.
create unique index edit_requests_one_pending_idx on public.edit_requests (student_id, field) where status = 'pending';

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company text not null,
  description text not null,
  apply_link text,
  deadline timestamptz not null,
  send_to_all boolean not null default false,
  batch_years int[] not null default '{}',
  department_ids uuid[] not null default '{}',
  min_cgpa numeric(4,2),
  max_standing_arrears int,
  max_history_arrears int,
  include_placed boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  status public.application_status not null default 'applied',
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, student_id)
);
create index applications_student_idx on public.applications (student_id);

create table public.email_queue (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs (id) on delete set null,
  recipient text not null,
  subject text not null,
  body text not null,
  status public.email_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index email_queue_status_idx on public.email_queue (status, created_at);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- Failed login attempts, for rate limiting. Service role only.
create table public.login_attempts (
  id bigint generated always as identity primary key,
  username text not null,
  ip text,
  created_at timestamptz not null default now()
);
create index login_attempts_lookup_idx on public.login_attempts (username, created_at desc);

-- ---------- updated_at trigger ----------
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger departments_updated_at before update on public.departments for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger students_updated_at before update on public.students for each row execute function public.set_updated_at();
create trigger jobs_updated_at before update on public.jobs for each row execute function public.set_updated_at();
create trigger applications_updated_at before update on public.applications for each row execute function public.set_updated_at();

-- ---------- Helper functions for policies ----------
-- security definer so they can read profiles without recursing into its own policies.
create function public.auth_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.auth_department_id() returns uuid
language sql stable security definer set search_path = public as $$
  select department_id from public.profiles where id = auth.uid()
$$;

create function public.auth_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.students where profile_id = auth.uid()
$$;

create function public.auth_reg_no() returns text
language sql stable security definer set search_path = public as $$
  select reg_no from public.students where profile_id = auth.uid()
$$;

revoke execute on function public.auth_role(), public.auth_department_id(), public.auth_student_id(), public.auth_reg_no() from public, anon;
grant execute on function public.auth_role(), public.auth_department_id(), public.auth_student_id(), public.auth_reg_no() to authenticated;

-- ---------- Row-level security ----------
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.edit_requests enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.email_queue enable row level security;
alter table public.audit_log enable row level security;
alter table public.login_attempts enable row level security;

-- departments: everyone logged in can read; admin writes.
create policy departments_select on public.departments for select to authenticated using (true);
create policy departments_admin_insert on public.departments for insert to authenticated with check (public.auth_role() = 'admin');
create policy departments_admin_update on public.departments for update to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- profiles: own row; staff see their department; admin sees all. Writes go through the service role.
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.auth_role() = 'admin'
  or (public.auth_role() = 'staff' and department_id = public.auth_department_id())
);

-- students: student sees self; staff their department; admin all.
create policy students_select on public.students for select to authenticated using (
  profile_id = auth.uid()
  or public.auth_role() = 'admin'
  or (public.auth_role() = 'staff' and department_id = public.auth_department_id())
);
create policy students_insert on public.students for insert to authenticated with check (
  public.auth_role() = 'admin'
  or (public.auth_role() = 'staff' and department_id = public.auth_department_id())
);
create policy students_update on public.students for update to authenticated
  using (public.auth_role() = 'admin' or (public.auth_role() = 'staff' and department_id = public.auth_department_id()))
  with check (public.auth_role() = 'admin' or (public.auth_role() = 'staff' and department_id = public.auth_department_id()));

-- edit_requests: student creates and reads own; staff read and decide for their department; admin all.
create policy edit_requests_select on public.edit_requests for select to authenticated using (
  student_id = public.auth_student_id()
  or public.auth_role() = 'admin'
  or (public.auth_role() = 'staff' and exists (
    select 1 from public.students s where s.id = student_id and s.department_id = public.auth_department_id()))
);
create policy edit_requests_insert on public.edit_requests for insert to authenticated with check (
  student_id = public.auth_student_id() and status = 'pending' and decided_by is null
);
create policy edit_requests_update on public.edit_requests for update to authenticated
  using (
    public.auth_role() = 'admin'
    or (public.auth_role() = 'staff' and exists (
      select 1 from public.students s where s.id = student_id and s.department_id = public.auth_department_id()))
  );

-- jobs: everyone logged in can read (eligibility is enforced in the API); admin writes.
create policy jobs_select on public.jobs for select to authenticated using (true);
create policy jobs_admin_insert on public.jobs for insert to authenticated with check (public.auth_role() = 'admin');
create policy jobs_admin_update on public.jobs for update to authenticated
  using (public.auth_role() = 'admin') with check (public.auth_role() = 'admin');

-- applications: student applies and reads own; staff read and update their department; admin all.
create policy applications_select on public.applications for select to authenticated using (
  student_id = public.auth_student_id()
  or public.auth_role() = 'admin'
  or (public.auth_role() = 'staff' and exists (
    select 1 from public.students s where s.id = student_id and s.department_id = public.auth_department_id()))
);
create policy applications_insert on public.applications for insert to authenticated with check (
  student_id = public.auth_student_id() and status = 'applied'
);
create policy applications_update on public.applications for update to authenticated
  using (
    public.auth_role() = 'admin'
    or (public.auth_role() = 'staff' and exists (
      select 1 from public.students s where s.id = student_id and s.department_id = public.auth_department_id()))
  );

-- email_queue: admin reads; writes go through the service role.
create policy email_queue_admin_select on public.email_queue for select to authenticated using (public.auth_role() = 'admin');

-- audit_log: admin reads; anyone logged in may write their own entries.
create policy audit_log_admin_select on public.audit_log for select to authenticated using (public.auth_role() = 'admin');
create policy audit_log_insert on public.audit_log for insert to authenticated with check (actor_id = auth.uid());

-- login_attempts: no policies, so only the service role can touch it.

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', false, 51200, array['image/jpeg', 'image/png']),
  ('resumes', 'resumes', false, 512000, array['application/pdf'])
on conflict (id) do nothing;

-- Files sit under a folder named after the reg no: photos/{reg_no}/..., resumes/{reg_no}/...
create policy files_select on storage.objects for select to authenticated using (
  bucket_id in ('photos', 'resumes') and (
    (storage.foldername(name))[1] = public.auth_reg_no()
    or public.auth_role() = 'admin'
    or (public.auth_role() = 'staff' and exists (
      select 1 from public.students s
      where s.reg_no = (storage.foldername(name))[1] and s.department_id = public.auth_department_id()))
  )
);
create policy files_student_insert on storage.objects for insert to authenticated with check (
  bucket_id in ('photos', 'resumes') and (storage.foldername(name))[1] = public.auth_reg_no()
);
create policy files_student_update on storage.objects for update to authenticated using (
  bucket_id in ('photos', 'resumes') and (storage.foldername(name))[1] = public.auth_reg_no()
);
create policy files_student_delete on storage.objects for delete to authenticated using (
  bucket_id in ('photos', 'resumes') and (storage.foldername(name))[1] = public.auth_reg_no()
);
