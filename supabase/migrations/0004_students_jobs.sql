-- Phases 2 and 3: students, edit requests, jobs, applications, email queue, file buckets.
-- All writes go through server actions using the service role; authenticated users only get SELECT,
-- limited by the row-level security policies below.

create table public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  reg_no text not null unique,
  name text not null,
  department_id uuid not null references public.departments(id),
  section text,
  email text not null,
  phone text not null,
  batch_year int not null,
  tenth_pct numeric(5,2),
  twelfth_pct numeric(5,2),
  diploma_pct numeric(5,2),
  cgpa numeric(4,2),
  standing_arrears int not null default 0,
  history_arrears int not null default 0,
  certifications text,
  status text not null default 'active' check (status in ('active','placed','opted_out')),
  photo_path text,
  resume_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index students_dept_idx on public.students (department_id, batch_year);

create table public.edit_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  field text not null check (field in ('name','section','email','phone','tenth_pct','twelfth_pct','diploma_pct','cgpa','standing_arrears','history_arrears','certifications')),
  old_value text,
  new_value text not null,
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now()
);
create index edit_requests_student_idx on public.edit_requests (student_id, status);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company text not null,
  description text,
  apply_link text,
  deadline timestamptz,
  send_to_all boolean not null default false,
  batch_years int[],
  department_ids uuid[],
  min_cgpa numeric(4,2),
  max_standing_arrears int,
  max_history_arrears int,
  include_inactive boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  emails_queued_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null default 'applied' check (status in ('applied','shortlisted','selected','rejected')),
  applied_at timestamptz not null default now(),
  unique (job_id, student_id)
);

create table public.email_queue (
  id bigint generated always as identity primary key,
  job_id uuid references public.jobs(id) on delete cascade,
  recipient text not null,
  subject text not null,
  body text not null,
  status text not null default 'pending' check (status in ('pending','sent','failed')),
  attempts int not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index email_queue_status_idx on public.email_queue (status, id);

-- Eligibility rule shared by the student's job list and the email recipient preview.
create or replace function public.student_eligible(j public.jobs, s public.students) returns boolean
language sql stable as $$
  select coalesce(
    (s.status = 'active' or j.include_inactive)
    and (
      j.send_to_all
      or (
        (j.batch_years is null or s.batch_year = any(j.batch_years))
        and (j.department_ids is null or s.department_id = any(j.department_ids))
        and (j.min_cgpa is null or s.cgpa >= j.min_cgpa)
        and (j.max_standing_arrears is null or s.standing_arrears <= j.max_standing_arrears)
        and (j.max_history_arrears is null or s.history_arrears <= j.max_history_arrears)
      )
    ), false)
$$;

create or replace function public.current_student_id() returns uuid
language sql stable security definer set search_path = public as
$$ select id from public.students where user_id = auth.uid() $$;

create or replace function public.student_can_see_job(j public.jobs) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.students s where s.user_id = auth.uid() and public.student_eligible(j, s)) $$;

create or replace function public.student_dept(sid uuid) returns uuid
language sql stable security definer set search_path = public as
$$ select department_id from public.students where id = sid $$;

alter table public.students enable row level security;
alter table public.edit_requests enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.email_queue enable row level security;

-- students
create policy students_self on public.students for select to authenticated using (user_id = auth.uid());
create policy students_staff on public.students for select to authenticated
  using (public.current_role_name() = 'staff' and department_id = public.current_department());
create policy students_admin on public.students for select to authenticated using (public.current_role_name() = 'admin');

-- edit requests
create policy er_self on public.edit_requests for select to authenticated using (student_id = public.current_student_id());
create policy er_staff on public.edit_requests for select to authenticated
  using (public.current_role_name() = 'staff' and public.student_dept(student_id) = public.current_department());
create policy er_admin on public.edit_requests for select to authenticated using (public.current_role_name() = 'admin');

-- jobs: admin sees all, staff see all (to review applicants), students only jobs they are eligible for
create policy jobs_admin on public.jobs for select to authenticated using (public.current_role_name() in ('admin','staff'));
create policy jobs_student on public.jobs for select to authenticated
  using (public.current_role_name() = 'student' and public.student_can_see_job(jobs));

-- applications
create policy app_self on public.applications for select to authenticated using (student_id = public.current_student_id());
create policy app_staff on public.applications for select to authenticated
  using (public.current_role_name() = 'staff' and public.student_dept(student_id) = public.current_department());
create policy app_admin on public.applications for select to authenticated using (public.current_role_name() = 'admin');

-- email queue: admin only
create policy eq_admin on public.email_queue for select to authenticated using (public.current_role_name() = 'admin');

grant select on public.students, public.edit_requests, public.jobs, public.applications, public.email_queue to authenticated;
grant all on public.students, public.edit_requests, public.jobs, public.applications, public.email_queue to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on function public.student_eligible(public.jobs, public.students), public.current_student_id(),
  public.student_can_see_job(public.jobs), public.student_dept(uuid) to authenticated, service_role;

-- Private buckets (files are served through signed links only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos',  'photos',  false, 51200,  array['image/jpeg','image/png']),
  ('resumes', 'resumes', false, 512000, array['application/pdf'])
on conflict (id) do nothing;
