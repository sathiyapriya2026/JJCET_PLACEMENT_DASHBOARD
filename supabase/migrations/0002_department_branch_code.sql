-- 0002: departments get a short name (code, used in the Excel DEPARTMENT column and the UI)
-- and a numeric branch code (branch_code, embedded in reg nos). Both are text.
alter table public.departments drop constraint departments_code_check;
alter table public.departments add constraint departments_code_check check (code ~ '^[A-Z0-9&-]{2,12}$');

alter table public.departments add column branch_code text unique check (branch_code ~ '^[0-9]{3}$');
