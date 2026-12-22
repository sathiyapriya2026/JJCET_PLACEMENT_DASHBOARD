-- Offers entered by hand (for example from the placement sheet), next to offers that come from job applications.
-- Written only by the server (service role); signed-in users can read what their role may see.
create table public.student_offers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  company text not null check (length(btrim(company)) > 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index student_offers_student_idx on public.student_offers (student_id);
alter table public.student_offers enable row level security;

create policy so_self on public.student_offers for select to authenticated using (student_id = public.current_student_id());
create policy so_staff on public.student_offers for select to authenticated
  using (public.current_role_name() = 'staff' and public.student_dept(student_id) = public.current_department());
create policy so_admin on public.student_offers for select to authenticated using (public.current_role_name() = 'admin');

grant select on public.student_offers to authenticated;
grant all on public.student_offers to service_role;
