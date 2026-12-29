-- HR Connect: company HR contacts and the follow-ups made with them.
-- Read and written only by the server (service role) after the admin has entered the HR Connect PIN,
-- so there are deliberately no policies for signed-in users.
create table public.hr_contacts (
  id uuid primary key default gen_random_uuid(),
  company text not null check (length(btrim(company)) > 0),
  hr_name text not null check (length(btrim(hr_name)) > 0),
  designation text,
  phone text,
  email text,
  status text not null default 'New',
  appointment_at timestamptz,
  reminder_at timestamptz,
  reminder_done boolean not null default false,
  notes text,
  last_contacted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index hr_contacts_company_idx on public.hr_contacts (lower(company));
create index hr_contacts_reminder_idx on public.hr_contacts (reminder_at) where reminder_at is not null and not reminder_done;
create index hr_contacts_appointment_idx on public.hr_contacts (appointment_at) where appointment_at is not null;

create table public.hr_followups (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.hr_contacts(id) on delete cascade,
  note text not null check (length(btrim(note)) > 0),
  status text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index hr_followups_contact_idx on public.hr_followups (contact_id, created_at desc);

alter table public.hr_contacts enable row level security;   -- no policies: no client access
alter table public.hr_followups enable row level security;  -- no policies: no client access
grant all on public.hr_contacts, public.hr_followups to service_role;
