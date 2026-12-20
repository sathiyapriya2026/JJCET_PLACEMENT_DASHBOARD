-- seed.sql: the college's 10 departments. Run after all migrations. Safe to run more than once.
-- code = short name used in the Excel DEPARTMENT column; branch_code = numeric code in reg nos.
-- Both are text: never treat them as numbers. Admin can add HOD names and emails in the dashboard.
insert into public.departments (code, branch_code, name) values
  ('AI&DS',  '243', 'B.Tech. Artificial Intelligence and Data Science'),
  ('CSE',    '104', 'B.E. Computer Science and Engineering'),
  ('CSE-CS', '149', 'B.E. Computer Science and Engineering (Cyber Security)'),
  ('IT',     '205', 'B.Tech. Information Technology'),
  ('EEE',    '105', 'B.E. Electrical and Electronics Engineering'),
  ('ECE',    '106', 'B.E. Electronics and Communication Engineering'),
  ('AERO',   '101', 'B.E. Aeronautical Engineering'),
  ('CIVIL',  '103', 'B.E. Civil Engineering'),
  ('MECH',   '114', 'B.E. Mechanical Engineering'),
  ('MBA',    '631', 'MBA')
on conflict (code) do update set branch_code = excluded.branch_code, name = excluded.name;
