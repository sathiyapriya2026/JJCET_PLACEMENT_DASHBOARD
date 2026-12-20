# Backend rules (app/api/ and lib/)

You own: `app/api/**` route handlers, `lib/`, `supabase/` (migrations, seed).
You never edit: pages or layouts in `app/` outside `app/api/`, `Components/`, `public/`, `app/globals.css`.

## Structure
- Route handlers: `app/api/<resource>/route.ts` and `app/api/<resource>/[id]/route.ts`, exporting `GET`, `POST`, `PATCH`, `DELETE`.
- In Next.js 16 dynamic `params` is a Promise: `export async function GET(req: Request, { params }: { params: Promise<{ id: string }> })` then `const { id } = await params`.
- `lib/supabase/server.ts` (user-scoped client from cookies), `lib/supabase/admin.ts` (service role, server only), `lib/auth.ts` (`requireUser`, `requireRole`), `lib/validation/` (zod schemas), `lib/excel/` (parse and export), `lib/email/` (Nodemailer and queue), `lib/audit.ts`, `lib/http.ts` (response helpers), `lib/types.ts` (shared request and response types).
- Schema changes only as new SQL files in `supabase/migrations/`. Never edit an applied migration.

## Rules
- Follow the contract in `spec.md` exactly. If a change is needed, update `spec.md` in the same commit and say so.
- Response shape: success `{ data: ... }`; failure `{ error: { code, message, details? } }` with the status codes in `spec.md`. Use the helpers in `lib/http.ts`.
- First line of every handler: authenticate and check role with `requireRole(...)`. Staff are limited to their own `department_id`; students to their own `student_id`. Never take role or department from the request body.
- Validate every body, query and file with zod before touching the database.
- Use the user-scoped client so row-level security applies. Use the service-role client only for admin jobs (creating auth users, the email worker) and never return it or its key.
- Row-level security is on for every table; add policies in the same migration that adds a table.
- Write an `audit_log` row for uploads, edit-request decisions, applicant status changes, password resets and email batches.
- Vercel Hobby time limit: Excel imports run in chunks of 200 to 300 rows; the email worker sends at most 50 emails per call from `email_queue` and retries failed ones up to 3 times.
- Files: check type and size again on the server (photo JPG/PNG 20 to 50 KB, resume PDF 300 to 500 KB), store in private buckets, rename resumes to `Name_RegNo_Department.pdf`, return signed URLs that expire.
- Never log passwords, tokens, keys or full student records. Log ids instead.
- `cacheComponents` is on (see `next.config.ts`): data fetching is dynamic by default. Never add `"use cache"` to anything that returns personal or role-specific data, and do not add `runtime` or `dynamic` route segment exports.
