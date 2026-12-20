# CLAUDE.md: JJCET Placement Dashboard

Read this first. Then read `plan.md` (what we build and in what order) and `spec.md` (fields, API contract, errors).
Next.js-specific agent notes are in @AGENTS.md: this Next.js version is newer than most training data, so check `node_modules/next/dist/docs/` before using an API you are unsure of.

## Stack
| Area | Choice |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS v4 (`@import "tailwindcss"` in `app/globals.css`, no tailwind.config) |
| Database, auth, storage | Supabase (Postgres, Auth, Storage, row-level security) |
| Email | College SMTP via Nodemailer (or Google Workspace), sent from a queue in batches |
| Excel | SheetJS (`xlsx`) for import and export |
| Hosting | Vercel Hobby (functions time out at 10 to 60 s) |
| Package manager | npm |
| Next config | `cacheComponents` and `partialPrefetching` on (create-next-app default): fetching is dynamic unless marked `"use cache"` |

Roles: `admin`, `staff` (department staff), `student`. The HOD is a contact per department (gets emails and applicant lists), not a login.

## Data and keys
Tables (Supabase Postgres). PK = primary key, UQ = unique, FK = foreign key.

| Table | Keys | Main columns |
|---|---|---|
| `departments` | PK `id` (uuid), UQ `code` (short name, e.g. CSE), UQ `branch_code` (e.g. 104, text) | name, hod_name, hod_email |
| `profiles` | PK `id` = `auth.users.id`, FK `department_id` | role (`admin`/`staff`/`student`), full_name, must_change_password |
| `students` | PK `id` (uuid), UQ `reg_no`, FK `department_id`, FK `profile_id` | name, section, email, phone, batch_year, tenth_pct, twelfth_pct, diploma_pct, cgpa, standing_arrears, history_arrears, certifications, status (`active`/`placed`/`opted_out`), photo_path, resume_path |
| `edit_requests` | PK `id`, FK `student_id`, FK `decided_by` | field, old_value, new_value, note, status (`pending`/`approved`/`rejected`), decided_at, reject_reason |
| `jobs` | PK `id`, FK `created_by` | title, company, description, apply_link, deadline, batch_years, department_ids, min_cgpa, max_standing_arrears, max_history_arrears, include_placed, send_to_all |
| `applications` | PK `id`, FK `job_id`, FK `student_id`, UQ (`job_id`, `student_id`) | status (`applied`/`shortlisted`/`selected`/`rejected`), applied_at |
| `email_queue` | PK `id`, FK `job_id` | recipient, subject, body, status (`queued`/`sent`/`failed`), attempts, sent_at |
| `audit_log` | PK `id`, FK `actor_id` | action, entity, entity_id, details (jsonb), created_at |

- `reg_no` is the student's login username and the upsert key for Excel imports.
- Row-level security on every table: students see only their own rows, staff only their department, admin everything.
- Files live in private buckets `photos` and `resumes`, served by signed URLs. Resume path: `resumes/{reg_no}/Name_RegNo_Department.pdf`.

### Environment keys
Names only; values go in `.env.local` (never committed). Template: `.env.example`.

| Key | Where it is used |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server Supabase clients |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only (`lib/`, `app/api/`). Never import it in client code |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email sender in `lib/` |
| `APP_URL` | Links in emails |
| `CRON_SECRET` | Protects the email-queue worker route |
| `STUDENT_LOGIN_DOMAIN` | Optional. Students log in with their reg no, which maps to the hidden auth email `{reg_no}@{domain}` (default `students.jjcet.in`). Their real email stays in `students.email` |

## Folder ownership
The code is split into two sides. Each task belongs to one side.

| Side | Owns | Rules file |
|---|---|---|
| Frontend | `app/**` pages, layouts and route groups (everything in `app/` except `app/api/`), `Components/`, `app/globals.css`, `public/` | `Components/claude.md` |
| Backend | `app/api/**` route handlers, `lib/` (Supabase clients, validation, Excel parsing, email, auth helpers), `supabase/` (migrations, seed) | `app/api/claude.md` |
| Shared | `spec.md` (API contract), `plan.md`, this file, `package.json` | Change only when the task needs it, and say so in the commit |

Before working on a side, read its rules file: `Components/claude.md` (frontend) or `app/api/claude.md` (backend). Import frontend components as `@/Components/...` (the folder name is case-sensitive on Vercel).

**Never edit the other side's folders.** A frontend task does not touch `app/api/` or `lib/`. A backend task does not touch pages or `Components/`. If you need a change on the other side, write it as a task in `plan.md` or a contract change in `spec.md` instead.

The frontend talks to the backend only through the HTTP endpoints in `spec.md`. Shared TypeScript types for request and response bodies live in `lib/types.ts` (backend owns it; frontend may import types from it, never runtime code from `lib/`).

## Coding rules
- TypeScript strict. No `any` unless commented why. Use the `@/` import alias.
- Server Components by default. Add `"use client"` only for interactivity.
- Validate every input on the server (zod), even if the browser checked it.
- Every API response follows the shapes in `spec.md`: `{ data }` on success, `{ error: { code, message, details? } }` on failure.
- Check the caller's role and department on the server for every request. Never trust a role or department id from the client.
- Write an `audit_log` row for every upload, edit-request decision, status change and email batch.
- Long work goes in chunks: Excel rows 200 to 300 per call, emails 50 per call from `email_queue`.
- No secrets in code, logs or commits. Only `NEXT_PUBLIC_*` values may reach the browser.
- Keep files small and named by feature. Prefer plain functions over classes.
- `npm run build` and `npm run lint` must pass before every commit.
- Commit messages: short, present tense, say what changed.
