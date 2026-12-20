-- seed.sql: starting departments. PLACEHOLDER list until the college confirms the 10 codes and names.
-- Safe to run more than once. Admin can add HOD names and emails, or more departments, in the dashboard.
insert into public.departments (code, name) values
  ('CSE',   'Computer Science and Engineering'),
  ('IT',    'Information Technology'),
  ('ECE',   'Electronics and Communication Engineering'),
  ('EEE',   'Electrical and Electronics Engineering'),
  ('MECH',  'Mechanical Engineering'),
  ('CIVIL', 'Civil Engineering'),
  ('AI&DS', 'Artificial Intelligence and Data Science'),
  ('AI&ML', 'Artificial Intelligence and Machine Learning'),
  ('CSBS',  'Computer Science and Business Systems'),
  ('MBA',   'Master of Business Administration')
on conflict (code) do nothing;
