# spec.md: JJCET Placement Dashboard

The contract between frontend and backend. Source of truth for features, student fields, endpoints, JSON shapes and errors. Background and phases are in `plan.md`.

## 1. Features

**Admin**
- Create departments (code, name, HOD name and email) and department staff accounts; reset any password.
- Post JDs with eligibility rules (batch years, departments, minimum CGPA, maximum standing and history arrears, include placed) or "send to all students".
- Preview the eligible count and a sample before sending; then queue emails to the HOD, department staff and eligible students.
- View and download applicants for any JD; update applicant status; view the audit log and placement statistics.

**Department staff**
- Bulk upload students by Excel for their own department, with preview, row-level errors and a downloadable error report.
- View and search student profiles of their department; reset student passwords.
- Approve or reject student edit requests (reason required when rejecting).
- View and download their department's applicants per JD; update applicant status.

**Student**
- Log in with reg no; change the generated password on first login.
- View their own profile (read only); raise an edit request with proposed value and note.
- Upload a photo and a resume.
- See eligible JDs, apply (recorded, then sent to the external link) and see their application status.

**System**
- Applicant notifications to department staff, HOD and admin.
- Email queue sent in batches of 50, with retries and a sent or failed report.
- Audit log for every upload, edit request, decision, status change and email batch.

## 2. Student fields

| Field (API) | Excel column | Type | Rule | Student can request edit |
|---|---|---|---|---|
| `reg_no` | REG.NO. | string | Required, unique, login username | No |
| `name` | NAME | string | Required | Yes |
| `department_code` | DEPARTMENT | string | Required, must match a department short name (`code`, e.g. `CSE`, `AI&DS`, `CSE-CS`), ignoring case and extra spaces, and the uploader's department | No |
| `section` | SECTION | string or null | Optional | Yes |
| `email` | EMAIL ID | string | Required, valid email (college) | Yes |
| `phone` | PHONE NUMBER | string | Required, exactly 10 digits | Yes |
| `batch_year` | BATCH (or chosen in the upload form) | integer | Required, passing-out year, e.g. 2027 | No |
| `tenth_pct` | 10TH % | number | Required, 0 to 100 | Yes |
| `twelfth_pct` | 12TH% | number or null | 0 to 100; blank allowed for diploma students | Yes |
| `diploma_pct` | DIPLOMA | number or null | 0 to 100; blank allowed | Yes |
| `cgpa` | CGPA | number | Required, 0 to 10, two decimals | Yes |
| `standing_arrears` | NO. OF STANDING ARREARS | integer | Required, 0 or more | Yes |
| `history_arrears` | NO. OF HISTORY OF ARREARS | integer | Required, 0 or more | Yes |
| `certifications` | CERTIFICATION NAME | string[] | Comma separated in Excel, stored as a list | Yes |
| `status` | (not in sheet) | `active` \| `placed` \| `opted_out` | Default `active`, set by staff or admin | No |
| `photo_url` | (upload) | string or null | Signed URL; JPG or PNG, 20 to 50 KB | Upload, not edit request |
| `resume_url` | (upload) | string or null | Signed URL; PDF, 300 to 500 KB, saved as `Name_RegNo_Department.pdf` | Upload, not edit request |

Either `twelfth_pct` or `diploma_pct` must be present. Excel header matching ignores case, spaces and dots. `S.NO.` is ignored.

## 3. API conventions

- Base path `/api`. JSON in and out, except file uploads (`multipart/form-data`) and downloads (`.xlsx`).
- Auth: Supabase session cookie. Every endpoint except `POST /api/auth/login` requires a logged-in user.
- Success: `200` or `201` with `{ "data": ... }`. Lists: `{ "data": [...], "page": 1, "page_size": 50, "total": 812 }`.
- List query params: `page` (default 1), `page_size` (default 50, max 200), `q` (search), plus filters listed per endpoint.
- Failure: `{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable text", "details": { ... } } }`.
- Dates are ISO 8601 strings in UTC; the UI shows IST.

### Error codes

| HTTP | `code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body, query or file fails validation. `details` maps field to message, or lists row errors |
| 400 | `FILE_INVALID` | Wrong file type, size outside limits |
| 401 | `UNAUTHENTICATED` | No or expired session |
| 403 | `FORBIDDEN` | Role or department not allowed (e.g. staff touching another department) |
| 403 | `PASSWORD_CHANGE_REQUIRED` | User must change the generated password first |
| 404 | `NOT_FOUND` | Resource missing or not visible to this user |
| 409 | `CONFLICT` | Duplicate (department code, staff email, already applied, request already decided) |
| 410 | `DEADLINE_PASSED` | Applying to a JD after its deadline |
| 422 | `NOT_ELIGIBLE` | Student does not meet the JD's eligibility rules |
| 429 | `RATE_LIMITED` | Too many login attempts or requests |
| 500 | `INTERNAL_ERROR` | Unexpected error; message is generic, details are logged server side |

## 4. Endpoints

Role column: A = admin, S = staff (own department only), St = student (own data only).

### Auth
| Method | Path | Role | Body | Returns |
|---|---|---|---|---|
| POST | `/api/auth/login` | public | `{ "username": "reg_no or email", "password": "..." }` | `{ data: { user: User, must_change_password: boolean } }` |
| POST | `/api/auth/logout` | any | none | `{ data: { ok: true } }` |
| POST | `/api/auth/change-password` | any | `{ "current_password", "new_password" }` (min 8 chars) | `{ data: { ok: true } }` |
| GET | `/api/me` | any | none | `{ data: User }` |

`User` = `{ "id": "uuid", "role": "admin" | "staff" | "student", "name": "...", "email": "...", "department": { "id", "code", "name" } | null, "student_id": "uuid" | null }`

### Departments (admin)
| Method | Path | Role | Body | Returns |
|---|---|---|---|---|
| GET | `/api/departments` | A, S | none | `{ data: Department[] }` |
| POST | `/api/departments` | A | `{ "code": "CSE", "branch_code": "104", "name": "B.E. Computer Science and Engineering", "hod_name": "...", "hod_email": "..." }` | `201 { data: Department }` |
| PATCH | `/api/departments/:id` | A | any of the POST fields | `{ data: Department }` |

### Staff accounts (admin)
| Method | Path | Role | Body | Returns |
|---|---|---|---|---|
| GET | `/api/staff?department_id=` | A | none | list of `Staff` |
| POST | `/api/staff` | A | `{ "name", "email", "department_id" }` | `201 { data: { staff: Staff, temp_password: "..." } }` |
| POST | `/api/staff/:id/reset-password` | A | none | `{ data: { temp_password: "..." } }` |

### Students
| Method | Path | Role | Body / query | Returns |
|---|---|---|---|---|
| GET | `/api/students` | A, S | `q`, `department_id` (A only), `batch_year`, `status`, `min_cgpa`, `max_standing_arrears` | list of `Student` |
| GET | `/api/students/:id` | A, S, St (self) | none | `{ data: Student }` |
| GET | `/api/students/me` | St | none | `{ data: Student }` |
| PATCH | `/api/students/:id/status` | A, S | `{ "status": "active" \| "placed" \| "opted_out" }` | `{ data: Student }` |
| POST | `/api/students/:id/reset-password` | A, S | none | `{ data: { temp_password } }` |
| GET | `/api/students/template` | A, S | none | `.xlsx` template download |

`Student` = the fields in section 2, plus `"id"`, `"department": { "id", "code", "name" }`, `"created_at"`, `"updated_at"`.

### Excel import (staff)
| Method | Path | Role | Body | Returns |
|---|---|---|---|---|
| POST | `/api/students/import/preview` | S, A | multipart: `file` (.xlsx), `batch_year` | `{ data: { import_id, total_rows, new: n, updated: n, unchanged: n, errors: RowError[], changes: RowChange[] } }` |
| POST | `/api/students/import/:import_id/commit` | S, A | `{ "offset": 0, "limit": 250 }` | `{ data: { processed, next_offset \| null } }` (frontend calls again until `next_offset` is null) |
| GET | `/api/students/import/:import_id/errors` | S, A | none | `.xlsx` error report (row number, reg no, reason) |

`RowError` = `{ "row": 14, "reg_no": "...", "field": "cgpa", "message": "CGPA must be between 0 and 10" }`
`RowChange` = `{ "reg_no": "...", "action": "new" | "update", "fields": { "cgpa": { "old": 7.8, "new": 8.1 } } }`
Rows for another department are returned as errors, never imported.

### Edit requests
| Method | Path | Role | Body / query | Returns |
|---|---|---|---|---|
| POST | `/api/edit-requests` | St | `{ "field": "cgpa", "new_value": "8.1", "note": "Sem 6 result" }` | `201 { data: EditRequest }` |
| GET | `/api/edit-requests` | St (own), S (department), A | `status` | list of `EditRequest` |
| POST | `/api/edit-requests/:id/approve` | S, A | none | `{ data: EditRequest }` (profile updated) |
| POST | `/api/edit-requests/:id/reject` | S, A | `{ "reason": "..." }` (required) | `{ data: EditRequest }` |

`EditRequest` = `{ "id", "student": { "id", "reg_no", "name" }, "field", "old_value", "new_value", "note", "status": "pending" | "approved" | "rejected", "reject_reason", "decided_by", "decided_at", "created_at" }`
Only fields marked "Yes" in section 2 are accepted. One pending request per field per student (else `409`).

### Files (student)
| Method | Path | Role | Body | Returns |
|---|---|---|---|---|
| POST | `/api/students/me/photo` | St | multipart `file` (JPG/PNG, 20 to 50 KB) | `{ data: { photo_url } }` |
| POST | `/api/students/me/resume` | St | multipart `file` (PDF, 300 to 500 KB) | `{ data: { resume_url, file_name: "Name_RegNo_Department.pdf" } }` |

### Jobs (JDs)
| Method | Path | Role | Body / query | Returns |
|---|---|---|---|---|
| GET | `/api/jobs` | A, S, St (eligible only) | `status=open\|closed` | list of `Job` |
| GET | `/api/jobs/:id` | A, S, St (if eligible) | none | `{ data: Job }` (students also get `applied: boolean`, `application_status`) |
| POST | `/api/jobs` | A | `JobInput` | `201 { data: Job }` |
| PATCH | `/api/jobs/:id` | A | part of `JobInput` | `{ data: Job }` |
| POST | `/api/jobs/eligibility-preview` | A | `JobInput` eligibility fields | `{ data: { count, by_department: [{ code, count }], sample: Student[] (max 20) } }` |
| POST | `/api/jobs/:id/notify` | A | `{ "to_hod": true, "to_staff": true, "to_students": true }` | `{ data: { queued: n } }` |

`JobInput` = `{ "title", "company", "description", "apply_link": "https://...", "deadline": "ISO date", "send_to_all": false, "batch_years": [2027], "department_ids": ["uuid"], "min_cgpa": 6.5, "max_standing_arrears": 0, "max_history_arrears": 2, "include_placed": false }`
`Job` = `JobInput` + `{ "id", "created_by", "created_at", "applicant_count" }`

### Applications
| Method | Path | Role | Body / query | Returns |
|---|---|---|---|---|
| POST | `/api/jobs/:id/apply` | St | none | `201 { data: { application: Application, redirect_url: apply_link } }` |
| GET | `/api/jobs/:id/applications` | A, S (own department) | `status`, `department_id` (A) | list of `Application` with student summary |
| GET | `/api/jobs/:id/applications/export` | A, S (own department) | same filters | `.xlsx` download |
| PATCH | `/api/applications/:id` | A, S | `{ "status": "applied" \| "shortlisted" \| "selected" \| "rejected" }` | `{ data: Application }` |
| GET | `/api/applications/me` | St | none | list of `Application` with job summary |

`Application` = `{ "id", "job_id", "student": { "id", "reg_no", "name", "department_code", "cgpa", "email", "phone" }, "status", "applied_at" }`
Apply errors: `410 DEADLINE_PASSED`, `422 NOT_ELIGIBLE`, `409 CONFLICT` (already applied). A new application queues a notification to that department's staff, the HOD and admin.

### Email queue and audit
| Method | Path | Role | Body / query | Returns |
|---|---|---|---|---|
| POST | `/api/email/worker` | cron (header `Authorization: Bearer CRON_SECRET`) | none | `{ data: { sent, failed, remaining } }` (max 50 per call) |
| GET | `/api/email/report?job_id=` | A | none | `{ data: { queued, sent, failed, failures: [{ recipient, error }] } }` |
| GET | `/api/audit-log` | A | `actor_id`, `action`, `from`, `to` | list of `AuditEntry` |
| GET | `/api/stats` | A | `batch_year` | `{ data: { students, placed, by_department: [...], jobs, applications } }` |

`AuditEntry` = `{ "id", "actor": { "id", "name", "role" }, "action", "entity", "entity_id", "details", "created_at" }`
