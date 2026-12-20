# JJCET_PLACEMENT_DASHBOARD

Placement dashboard for JJCET: admin, department staff and student logins, Excel student import, JD notifications and applications.

- Plan and phases: [plan.md](plan.md)
- Features, student fields and API contract: [spec.md](spec.md)
- Stack, folder ownership and coding rules: [CLAUDE.md](CLAUDE.md)

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values.
3. `npm run dev` and open http://localhost:3000

## First-time Supabase setup
1. Create a free project at https://supabase.com (pick the Mumbai region).
2. In **Project Settings → API**, copy the project URL, the anon (publishable) key and the service role (secret) key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Never commit this file.
3. In the **SQL Editor**, run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql` (placeholder departments, editable later in the dashboard).
4. In **Authentication → Sign In / Providers**, turn off "Allow new users to sign up". Accounts are created only by the admin and staff.
5. Create the first admin: `npm run seed:admin -- you@college.edu "Your Name"`. It prints a temporary password once.
6. `npm run dev`, open http://localhost:3000/login, log in with that email and password, and set your own password.

## Logins
- Admin and staff log in with their email. Students log in with their register number.
- Every new account gets a temporary password and must change it at first login.
