# Operations: load test results, backups, storage

## Load test (one batch, 800 students, real Supabase project, local mail sink)
| Task | Result |
|---|---|
| Check an 800-row Excel (preview) | 5 seconds |
| Import 800 new students (creates 800 logins) | 174 s with the first settings; the import now uses 25 rows per request with 10 parallel logins, 200 rows took 37 s (about 5 rows/s, so about 2.7 min for 800) |
| Re-upload 800 existing students (updates) | 95 s |
| Eligibility preview over 1,000 students | under 1 s, count matched the database exactly (843) |
| Queue 845 emails | 5 s |
| Send 845 emails in batches of 50 | first version 1.7 mails/s; after pooling the SMTP connection and sending 5 at once, about 23 mails/s (695 mails in 31 s), 0 failed, 845 received, no duplicates |
| Pages with 1,000 students (list, search, job, audit) | 1.1 to 2.3 s each on a dev server |

Real SMTP was **not** tested (local sink only). Real throughput depends on the college mail server.

Fix found by the test: sending mails one by one with a new connection each was too slow for a serverless time limit; the mail sender now reuses connections and stops starting new mails after 25 s per batch (the page asks for the next batch).

## Backups
Supabase Free has no point-in-time restore; Pro has daily backups. In both cases keep your own copy:

```powershell
node --env-file=.env.local scripts/backup.mjs --files --out D:\Backups
```
- Writes one JSON file per table plus the list of logins (no password hashes), and with `--files` the photos and resumes.
- Takes a few seconds for the data; the files part grows with storage.
- Run **weekly** in the placement season and **before any import, archive or migration**. Store the folder off this PC; it holds personal data.
- Restore is manual: re-import the JSON into the tables (ask a developer), so test a restore on a spare Supabase project once.

## Storage limit
About 3,200 students x (50 KB photo + 500 KB resume) is roughly 1.7 GB, above Supabase Free's 1 GB. Choose one:
1. **Supabase Pro** (recommended before rollout).
2. Archive finished batches:
```powershell
node --env-file=.env.local scripts/backup.mjs --files --out D:\Backups
node --env-file=.env.local scripts/archive-batch.mjs 2024            # dry run, shows counts
node --env-file=.env.local scripts/archive-batch.mjs 2024 --confirm  # deletes the files
```
Student records stay; only the photo and resume files of that batch are deleted. This cannot be undone, so back up first.

Check usage in Supabase: Project settings, Usage.
