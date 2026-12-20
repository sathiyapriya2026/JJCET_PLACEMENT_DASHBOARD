// Backs up the placement data to a dated folder: one JSON file per table, plus (optionally) the uploaded files.
//
// Usage (PowerShell, from the project folder):
//   node --env-file=.env.local scripts/backup.mjs                 # data only, into backups/<date>/
//   node --env-file=.env.local scripts/backup.mjs --files         # also download photos and resumes
//   node --env-file=.env.local scripts/backup.mjs --out D:\Backups
//
// Keep backups OFF the project folder in real use (a different drive or cloud storage). They hold student personal data.
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const withFiles = args.includes("--files");
const outIdx = args.indexOf("--out");
const root = outIdx >= 0 ? args[outIdx + 1] : "backups";
const dir = path.join(root, new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-"));
fs.mkdirSync(dir, { recursive: true });

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const TABLES = ["departments", "profiles", "students", "edit_requests", "jobs", "applications", "email_queue", "audit_log"];

async function all(table) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select("*").range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const summary = {};
for (const t of TABLES) {
  const rows = await all(t);
  fs.writeFileSync(path.join(dir, `${t}.json`), JSON.stringify(rows, null, 1));
  summary[t] = rows.length;
}

// Auth accounts (email, id, created) so logins can be matched back to profiles. Password hashes are NOT included.
const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  users.push(...data.users.map((u) => ({ id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.last_sign_in_at })));
  if (data.users.length < 1000) break;
}
fs.writeFileSync(path.join(dir, "auth_users.json"), JSON.stringify(users, null, 1));
summary.auth_users = users.length;

if (withFiles) {
  let n = 0;
  for (const bucket of ["photos", "resumes"]) {
    const { data: students } = await sb.from("students").select(bucket === "photos" ? "photo_path" : "resume_path").not(bucket === "photos" ? "photo_path" : "resume_path", "is", null);
    for (const s of students ?? []) {
      const p = s.photo_path ?? s.resume_path;
      const { data, error } = await sb.storage.from(bucket).download(p);
      if (error) { console.error("skip", bucket, p, error.message); continue; }
      const dest = path.join(dir, "files", bucket, p);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, Buffer.from(await data.arrayBuffer()));
      n++;
    }
  }
  summary.files = n;
}
console.log("Backup written to", path.resolve(dir));
console.table(summary);
