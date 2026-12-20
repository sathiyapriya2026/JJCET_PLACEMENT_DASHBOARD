# JJCET_PLACEMENT_DASHBOARD

Placement dashboard for JJCET: admin, department staff and student logins, Excel student import,
edit requests, photo and resume upload, job notifications by email, applications and applicant lists.
Plan and phases: [plan.md](plan.md).

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values (never commit `.env.local`).
3. `npm run dev` and open http://localhost:3000

## First-time Supabase setup
1. Create a project at https://supabase.com (region: Mumbai).
2. From **Project Settings → API Keys**, put the Project URL, Publishable (anon) key and Secret (service role) key
   into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   Also set `DEFAULT_PASSWORD` (8+ characters), used when an admin resets a staff password.
3. In the **SQL Editor**, run every file in `supabase/migrations` in number order (0001 to 0005), then `supabase/seed.sql`
   (the 10 departments with short names and branch codes).
4. In **Authentication → Sign In / Providers**, turn off "Allow new users to sign up".
5. Create the first admin:
   `node --env-file=.env.local scripts/create-admin.mjs you@college.edu "Your Name" "TempPass123"`
6. Log in at http://localhost:3000/login and set your own password.

## Logins
- Admin and staff log in with their email. Students log in with their reg no.
- A new student's starting password is their reg no. Everyone must change the starting password at first login.
- Admin resets a staff password to `DEFAULT_PASSWORD`; staff or admin reset a student's password back to the reg no.

## Departments
The Excel DEPARTMENT column uses the short name (AI&DS, CSE, CSE-CS, IT, EEE, ECE, AERO, CIVIL, MECH, MBA).
Matching ignores case and spaces, and the branch code (for example 104) is accepted too.
