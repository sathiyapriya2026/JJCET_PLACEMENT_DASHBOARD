# Admin guide

## One-time setup
See [rollout.md](rollout.md) for environment variables, the database migrations (0001 to 0004) and creating the first admin with `scripts/create-admin.mjs`.

## Everyday tasks
- **Departments**: add departments and set each HOD's name and email (HODs receive the first-applicant notification).
- **Staff**: create a coordinator per department. **Reset to default** gives them the default password and forces a change.
- **Students**: all departments, with search and filters. You can also bulk upload for any department.
- **Requests**: profile-change requests from all departments.
- **Jobs**: post a job, then use **Preview eligible students** to see the count and a sample **before** saving. After saving press **Queue emails**, then **Send queued emails**. Keep the page open while the batches run; if it stops, press the button again, the queue resumes. Failed mails are retried up to 3 times and can be retried from the page.
- **Audit log**: who changed what (uploads, approvals, resets, status changes).

## Email limits
Mails go in batches of 50 through the college SMTP account. Check the daily send limit with IT before a big job (800 students needs 800+ sends). If the limit is lower, send in several days, since the queue keeps what is pending.

## Passwords
The default password is the `DEFAULT_PASSWORD` environment variable. Change it in the host settings, not in code.

## Backups and storage
See [operations.md](operations.md).
