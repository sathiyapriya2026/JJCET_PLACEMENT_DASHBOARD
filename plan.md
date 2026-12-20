# JJCET Placement Dashboard: Project Plan

## 1. Goal
A web dashboard where the placement cell manages students, posts job descriptions (JDs), emails the right people and collects applications.

**Roles:** Admin, Department Staff (one or more per department), Student. The Head of Department (HOD) receives emails and applicant lists.

## 2. Stack and scale
| Area | Choice |
|---|---|
| App | Next.js (App Router, TypeScript) |
| Hosting | Vercel Hobby |
| Database, auth, file storage | Supabase (Postgres, Auth, Storage, row-level security) |
| Email | College-domain mail (SMTP via Nodemailer, or Google Workspace account) |
| Scale | 10 departments, 4 batches, about 800 students per batch, so about 3,200 active students |

**Hobby-plan limits to design around**
- Vercel Hobby is for non-commercial use, and serverless functions time out after about 10 to 60 seconds.
  - Send emails in small batches (for example 50 per call) from a queue table, not in one request.
  - Process Excel uploads in chunks of 200 to 300 rows.
- Supabase free tier gives 1 GB of file storage.
  - 3,200 students x (about 40 KB photo + about 400 KB resume) is about 1.4 GB, so the free tier will fill up.
  - Plan for Supabase Pro, or keep resumes only for current and final-year batches and archive older ones.
- College SMTP or Gmail has daily send limits, often 500 to 2,000 a day. Check the limit with the college IT team before the first mass mail.

## 3. Student Excel format (provided: `STUDENT DATA FORMAT.xlsx`)
Columns, in order:

| Column | Notes |
|---|---|
| S.NO. | Ignored on import |
| REG.NO. | Unique key and student login username |
| NAME | Required |
| DEPARTMENT | Must match a department code |
| SECTION | Optional |
| EMAIL ID | Required, college email, used for notifications |
| PHONE NUMBER | Required, 10 digits |
| 10TH % | Number, 0 to 100 |
| 12TH% | Number, 0 to 100, may be blank for diploma students |
| DIPLOMA | Percentage, may be blank |
| CGPA | Number, 0 to 10 |
| NO. OF STANDING ARREARS | Integer, 0 or more |
| NO. OF HISTORY OF ARREARS | Integer, 0 or more |
| CERTIFICATION NAME | Free text, may hold several names separated by commas |

**Not in the sheet but needed:** passing-out year (batch). Staff pick it in the upload form for the whole file, or we add a BATCH column.

**Import rules**
- Staff can upload only rows for their own department. Rows for other departments are rejected.
- Validation runs row by row, and a downloadable error report lists the row number and reason for each failure.
- A re-upload of an existing REG.NO. updates the record. Staff see a preview of the changes before they confirm.
- Header names are matched leniently (case, spaces and dots ignored) so small template edits do not break the import.

## 4. Decisions on earlier open points
1. **Batch:** every student has a passing-out year. JDs can target year, departments, minimum CGPA, maximum standing arrears and maximum history of arrears.
2. **Contact details:** email and phone are required import columns. Notifications go to the college email.
3. **Student login:** username is the reg no. A starting password is generated, and the student must change it on first login. Staff can reset passwords.
4. **Apply flow:** a JD can carry an external link. The student clicks Apply inside the dashboard, which records them as an applicant, and is then sent to the link. The applicant lists are therefore always accurate.
5. **Results:** each applicant has a status of Applied, Shortlisted, Selected or Rejected, set by staff or admin. Per-round tracking comes later.
6. **Student status:** Active, Placed or Opted out. Eligible lists exclude Placed and Opted-out students unless the JD says otherwise.
7. **Audit log:** every edit request, approval, rejection, upload, status change and email sent is logged with who and when. Admin can view it.

## 5. Features by role
**Admin**
- Create departments and department staff accounts, and reset passwords.
- Create HOD records (name and email per department).
- Post JDs with eligibility rules, or "all students".
- Preview the eligible student count before sending, then send emails to the HOD, department staff and eligible students.
- View and download applicants for any JD, view the audit log, and see placement statistics.

**Department staff**
- Bulk upload students by Excel for their own department.
- See student profiles for their department.
- Approve or reject student edit requests, with a reason when rejecting.
- View and download the applicants of their department for each JD, and update applicant status.

**Student**
- Log in and view their own profile (read only).
- Raise an edit request for a field, with the proposed value and a note. The profile changes only when staff approve.
- Upload a photo and a resume.
- See the JDs they are eligible for, apply, and see their application status.

## 6. File rules
| File | Rule |
|---|---|
| Photo | JPG or PNG, 20 to 50 KB |
| Resume | PDF only, 300 to 500 KB |
| Resume name | `Name_RegNo_Department.pdf`, checked against the student's own record. The system can rename it automatically so students cannot get it wrong. |

- Check the size and type in the browser first and again on the server.
- Store files in private Supabase buckets and serve them through signed links.
- Show students the size limits and a link to a free compressor, since 300 KB is a tight limit for some resumes.

## 7. Data model (Supabase Postgres)
- `departments` (id, code, name, hod_name, hod_email)
- `profiles` (id, role, department_id, ...), linked to Supabase Auth
- `students` (reg_no unique, name, department_id, section, email, phone, batch_year, tenth_pct, twelfth_pct, diploma_pct, cgpa, standing_arrears, history_arrears, certifications, status, photo_path, resume_path)
- `edit_requests` (student_id, field, old_value, new_value, note, status, decided_by, decided_at, reject_reason)
- `jobs` (title, company, description, apply_link, deadline, eligibility rules, send_to_all, created_by)
- `applications` (job_id, student_id, status, applied_at), unique on job and student
- `email_queue` (job_id, recipient, subject, body, status, attempts, sent_at)
- `audit_log` (actor_id, action, entity, entity_id, details, created_at)

**Security:** row-level security on every table. Students see only their own rows, staff see only their department, admin sees everything. Login rate limiting, and no student can touch another student's files.

## 8. Build phases

### Phase 1: Foundation
- Next.js project, Supabase project, environment setup, and deploy on Vercel from GitHub.
- Database schema, row-level security and seed data (departments, one admin).
- Login for the three roles, forced password change, and role-based routing.
- Admin: create departments and staff accounts.

### Phase 2: Student data
- Excel template download and bulk upload with validation, preview and error report.
- Student profile pages (read only) and the staff student list with search and filters.
- Edit-request flow with staff approval and rejection.
- Photo and resume upload with the size, type and naming checks.

### Phase 3: Jobs and email
- JD posting with eligibility rules and an eligible-student preview.
- Email queue with batched sending, retries and a sent or failed report.
- In-dashboard Apply flow and applicant notifications to staff, HOD and admin.
- Applicant lists with Excel download, and status updates.
- Audit log view.

### Phase 4: Pilot and rollout
- Pilot with one department (about 80 students) and fix the issues found.
- Load test with 800 students (the size of one batch), covering bulk upload and a mass email.
- Roll out to all departments, with short user guides for staff and students.
- Backup routine and a plan for the Supabase storage limit.

## 9. Risks
| Risk | Mitigation |
|---|---|
| Email daily limits or spam filtering | Confirm limits with IT, send in batches, use a college address with SPF and DKIM set up |
| Storage over the free tier | Supabase Pro, or archive old batches |
| Dirty Excel data | Strict validation, preview and error report |
| Wrong eligibility sent to students | Preview the count and a sample before sending |
| Student data privacy | Row-level security, private buckets, audit log, access limited to staff roles |

## 10. Still to confirm
- College mail details (SMTP host or Google Workspace) and the daily sending limit.
- HOD names and emails for each of the 10 departments.
- Whether a BATCH column will be added to the Excel sheet.
- Target date for the pilot.
