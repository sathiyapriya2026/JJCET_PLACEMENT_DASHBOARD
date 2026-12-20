# Placement Dashboard — Brainstorm & Build Plan

## Context
A single college needs one place to run campus placements: admin posts job descriptions (JDs), department staff load student data, students view their (read-only) profile and request corrections, and eligible people are emailed. Constraints chosen: **free tier only (Vercel Hobby + Supabase Free)**, ~1–5k students, rule-based eligibility, transactional email service, student accounts auto-created from the Excel upload. Project folder `G:\placement dashboard project` is empty (greenfield).

## Recommended stack
- **Next.js (App Router, TypeScript)** on Vercel — UI + API route handlers in one repo.
- **Supabase**: Postgres + Auth + Storage + Row Level Security (RLS) for role isolation.
- **Email (Gmail)**: a dedicated placement-cell Gmail account, sent via **Nodemailer + Gmail SMTP** using a Google *App Password* (2-Step Verification on; stored only in Vercel env vars). `Reply-To` = same Gmail, so HOD/staff/student replies land in that Gmail inbox ("receiving"). Upgrade path: Gmail API with OAuth if you later need to read/process incoming mail inside the dashboard.
- **Excel**: SheetJS (`xlsx`) for parsing in the browser and generating downloads; `zod` for row validation.
- UI: Tailwind + shadcn/ui, TanStack Table for lists.

## Free-tier limits that shape the design (important)
| Limit | Impact | Mitigation |
|---|---|---|
| Supabase Storage 1 GB | 5k résumés × ~400 KB ≈ 2 GB (+ photos ~250 MB) | Fine up to ~2k students. For more, put files on Cloudflare R2 (10 GB free) behind the same upload API. |
| Supabase DB 500 MB | Plenty for text data | — |
| Supabase pauses idle projects (~1 week) | Site "down" in off-season | Cron ping (GitHub Action / Vercel cron) weekly. |
| Vercel Hobby: 4.5 MB request body, ~10 s function time | Big Excel upload fails if posted whole | Parse Excel **in the browser**, send rows in chunks of ~200. |
| Vercel Hobby is non-commercial | OK for a college internal tool; note it | — |
| Gmail sending limit: ~500 recipients/day (personal), ~2,000/day (Workspace); Vercel function ≤10 s | A JD to 3k students can't go in one day or one request | `email_queue` table; a Vercel Cron (daily/hourly, free) sends ~100 per run in BCC batches of ≤50 until drained; HOD/staff/admin mails go first. Admin sees progress and failures. In-app notification is instant for everyone. |
| Gmail spam/ban risk on bulk mail | Account may be throttled | Dedicated account, no attachments, plain template, send gradually; avoid using a personal inbox. |
| Supabase Auth creating 5k users | Admin API is rate-limited | Create in chunks with progress UI; students log in with `regno@students.local`-style synthetic email + password (no real email needed). |

## Roles & access (enforced with RLS, not just UI)
- **Admin**: creates departments, creates department staff accounts (and HOD contact), posts JDs, sends mail, sees/downloads everything.
- **Staff (per department)**: sees only own department's students; bulk-uploads Excel; approves/rejects edit requests; sees applicants of own department; downloads them.
- **Student**: sees only own profile (read-only), raises edit requests, uploads photo/résumé, sees eligible JDs, applies.
- **HOD**: modelled as a department contact (email, name) that receives mails and applicant digests. Optional later: read-only HOD login. *(Assumption — confirm.)*

## Data model (core tables)
- `departments(id, name, hod_name, hod_email)`
- `profiles(id → auth.users, role, department_id, must_change_password)`
- `students(id, reg_no unique, name, department_id, tenth_pct, twelfth_pct, diploma_pct, cgpa, standing_arrears, arrear_history, photo_path, resume_path, updated_at)`
- `certifications(id, student_id, name)` — one row per certificate (Excel cell split by `;`/`,`).
- `edit_requests(id, student_id, field, old_value, new_value, reason, status[pending|approved|rejected], reviewed_by, reviewed_at, review_note)`
- `jds(id, company, role, description, apply_link, ctc, last_date, audience[all|eligible], criteria jsonb{min_10,min_12,min_cgpa,max_arrears,departments[]}, created_by)`
- `jd_recipients` / `email_log(id, jd_id, recipient_type, email, status, sent_at)`
- `applications(id, jd_id, student_id, link_clicked_at, confirmed_applied_at)` unique(jd_id, student_id)
- `audit_log(actor, action, entity, before, after, at)`

## Key flows
1. **Staff bulk upload**: download template → fill → browser parses → row-level validation preview (errors highlighted, reg-no/department must match staff's department) → chunked upsert by `reg_no` → auto-create student auth user (username = reg no, initial password = e.g. DOB or reg no, `must_change_password=true`). Re-upload updates data; show created/updated/failed counts and a downloadable error report.
2. **Student profile is read-only**: no UPDATE policy on `students` for students. They click "Request correction" next to a field → `edit_requests`. Staff reviews old vs new → approve applies the change in one transaction + audit log; student is notified.
3. **File uploads** (server-validated, not just client): 
   - Photo: JPG/PNG, 20–50 KB — client auto-resizes/compresses into range; server rejects otherwise.
   - Résumé: PDF only (check magic bytes `%PDF`, not just extension), 300–500 KB, **filename auto-set to `Name_RegNo_Department.pdf`** by the server so students can't get it wrong. Show a tip (compress/export settings) when out of range.
   - Private bucket, signed URLs; staff/admin can view, student only own.
4. **JD posting (admin)**: form + criteria builder (min 10th/12th/CGPA, max standing arrears, departments, or "All students"). Live preview "N eligible students". On publish: compute recipients, queue emails to HODs, department staff, eligible students; also in-app notification.
5. **Applying**: JD points to an external link. Because the external site can't tell us who applied, flow = student clicks tracked "Apply" link (logged) → returns and presses **"I have applied"** (confirmation). Optional: admin can also upload a company's shortlist Excel later.
6. **Applicant notifications & download**: on each confirmation (or a daily digest to respect email limits) notify the student's department staff, HOD and admin. Applicants table per JD with filters; **download Excel** (admin: all; staff/HOD: own department). Includes all profile fields + résumé link.

## Edge cases worth deciding early
- Reg-no uniqueness across departments; staff trying to upload another department's rows (reject).
- Eligibility recomputed when a profile edit is approved (student may become eligible/ineligible).
- Arrears: "Standing arrears" = integer count; "History" = integer or text? (suggest count + optional text.)
- Diploma students (lateral entry) have no 12th % — fields nullable, criteria treat as "not applicable".
- Password reset for students without real email → staff/admin-triggered reset.
- Data privacy: students' marks are personal data; restrict by RLS, log downloads.

## Suggested build phases
1. Scaffold Next.js + Supabase, schema + RLS, auth with 3 roles, admin creates departments/staff.
2. Staff Excel upload + student auto-accounts + student read-only profile.
3. Edit-request workflow + audit log.
4. Photo/résumé uploads with validation.
5. JD posting, criteria engine, email queue.
6. Applications, notifications, Excel downloads, dashboards/counts.
7. Hardening: RLS tests, keep-alive cron, error report exports, deploy to Vercel.

## Critical files (once scaffolded)
- `supabase/migrations/*.sql` — schema + RLS policies
- `app/(admin)/…`, `app/(staff)/…`, `app/(student)/…` — role-segregated routes
- `app/api/students/bulk/route.ts`, `app/api/uploads/*`, `app/api/jds/*`
- `lib/eligibility.ts`, `lib/excel.ts`, `lib/mail.ts`

## Verification
- RLS tests: staff A cannot read dept B; student cannot update `students`; student cannot read others' files.
- Upload a 1,000-row Excel with deliberate errors → correct created/updated/failed counts.
- Edit-request round trip: request → approve → profile updated + audit row.
- File rules: reject 19 KB/51 KB photo, 299/501 KB résumé, non-PDF renamed `.pdf`.
- Create JD with criteria → eligible count matches manual SQL; emails logged to HOD/staff/students.
- Apply flow → staff/HOD/admin notified; Excel download opens with correct rows per role.
- Deploy to Vercel preview and run the same checks against free-tier Supabase.

## Open questions to confirm before building
1. Is a separate HOD login needed, or is HOD email-only?
2. Expected student count (decides if Supabase 1 GB storage is enough or R2 is needed).
3. Initial student password rule (DOB vs reg no)?
4. Should "applied" be self-confirmed, or verified via company shortlist upload?
5. Gmail "receiving": is it enough that replies land in the placement Gmail inbox, or must the dashboard read incoming mail (needs Gmail API + OAuth)?
6. Personal Gmail (~500/day) or Google Workspace (~2,000/day)?
