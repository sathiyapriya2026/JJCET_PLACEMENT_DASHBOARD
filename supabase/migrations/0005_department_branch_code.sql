-- Each department keeps its short name (code, used in the Excel DEPARTMENT column, e.g. CSE)
-- and its numeric branch code (branch_code, part of the reg no, e.g. 104). Both are text.
alter table public.departments add column if not exists branch_code text unique
  check (branch_code ~ '^[0-9]{3}$');
