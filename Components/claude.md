# Frontend rules (Components/ and app/ pages)

You own: `Components/`, every page, layout, loading and error file in `app/` except `app/api/`, `app/globals.css` and `public/`.
You never edit: `app/api/`, `lib/` (except importing types from `lib/types.ts`), `supabase/`.

## Structure
- `Components/ui/`: generic pieces (Button, Input, Table, Modal, Badge, FileDrop, Toast).
- `Components/<feature>/`: feature pieces, e.g. `Components/students/StudentTable.tsx`, `Components/jobs/JobForm.tsx`.
- Pages by role with route groups: `app/(auth)/login`, `app/admin/...`, `app/staff/...`, `app/student/...`.
- One component per file, PascalCase file name matching the export.

## Rules
- Server Components by default. Use `"use client"` only for forms, uploads, filters and other interactive parts, and keep those leaf components small.
- Get data only through the API in `spec.md` (`fetch("/api/...")`) or server-side calls to the same endpoints. Never call Supabase with the service role key, and never import runtime code from `lib/`.
- Handle the three states for every data view: loading, empty, error. Show `error.message` from the API response.
- Forms: disable the submit button while sending, show field errors from `error.details`.
- File checks in the browser before upload (the server checks again):
  - Photo: JPG or PNG, 20 to 50 KB.
  - Resume: PDF only, 300 to 500 KB. Show the limits and a link to a free compressor.
- Students see their profile read-only. Changes go through the "Request edit" flow only.
- Styling: Tailwind utility classes only, no CSS modules or inline style objects. Mobile first; tables scroll horizontally on small screens.
- Accessibility: every input has a label, buttons have text or `aria-label`, colour is never the only signal.
- Show dates in IST (Asia/Kolkata), formatted `DD MMM YYYY`.
- No secrets, no `SUPABASE_SERVICE_ROLE_KEY`, no `process.env` other than `NEXT_PUBLIC_*`.
