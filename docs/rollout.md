# Pilot and rollout

## Before the pilot (checklist)
- [ ] Supabase project on **Pro** (backups, storage).
- [ ] Migrations 0001 to 0004 applied in order (SQL editor).
- [ ] Supabase Auth: shorten JWT expiry if possible (Authentication, Sessions).
- [ ] Hosting (e.g. Vercel) with environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `DEFAULT_PASSWORD`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `NEXT_PUBLIC_SITE_URL` (the live address).
- [ ] College SMTP: confirm the **daily and hourly send limit**, set SPF and DKIM for the sending domain, send a test to a Gmail and an Outlook address and check it is not in spam.
- [ ] Admin created with `scripts/create-admin.mjs`, password changed.
- [ ] Departments and HOD emails filled in (plan section 10 open items: HOD data, BATCH column, SMTP details).
- [ ] Backup taken and a restore tested once.

## Pilot (one department, about 80 students)
1. Create that department's coordinator. Walk them through the staff guide.
2. Upload the department's students. Check the preview errors with them.
3. Give students the student guide. Watch the first sign-ins (forced password change, photo and resume size rules).
4. Post one **real or dummy** job with a small eligible group, send the mails, have 5 to 10 students apply, and download the applicant Excel.
5. Collect feedback for one to two weeks using the checklist below, fix issues, then roll out.

### Feedback checklist
- Could students sign in and change the password without help? How many needed a reset?
- Did photo and resume uploads fail? Why (size, type)?
- Did mails arrive in the inbox, how fast, any in spam?
- Was the eligible list right? Any student missing or wrongly included?
- Which screens confused staff? What took the most time?
- Any wrong data after import (CGPA, arrears, phone)?

## Rollout to all departments
1. Fix pilot issues and redeploy.
2. Create one coordinator per department; hold a 30-minute walkthrough.
3. Upload departments one at a time (about 3 minutes per 800 rows; keep the tab open).
4. Announce to students with the student guide and the site address; remind them the starting password is their register number.
5. During the first week, check the audit log and the failed-email count daily; run a backup before each large upload.

## Go-live checks
- [ ] A student can sign in, upload files, see only eligible jobs and apply.
- [ ] Staff can only see their own department.
- [ ] Mails are delivered and the failed count stays at 0.
- [ ] Backup folder exists and is stored off the server.
