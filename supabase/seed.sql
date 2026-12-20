-- seed.sql: the college's 10 departments. Codes are the numeric branch codes, stored as text
-- (keep leading zeros, never treat them as numbers). Safe to run more than once.
-- Admin can add HOD names and emails, or more departments, in the dashboard.
insert into public.departments (code, name) values
  ('243', 'B.Tech. Artificial Intelligence and Data Science'),
  ('104', 'B.E. Computer Science and Engineering'),
  ('149', 'B.E. Computer Science and Engineering (Cyber Security)'),
  ('205', 'B.Tech. Information Technology'),
  ('105', 'B.E. Electrical and Electronics Engineering'),
  ('106', 'B.E. Electronics and Communication Engineering'),
  ('101', 'B.E. Aeronautical Engineering'),
  ('103', 'B.E. Civil Engineering'),
  ('114', 'B.E. Mechanical Engineering'),
  ('631', 'MBA')
on conflict (code) do nothing;
