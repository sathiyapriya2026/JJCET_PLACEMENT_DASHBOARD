// Frees storage by deleting the photos and resumes of an old batch (passing-out year). Student records stay.
// Supabase's free tier has 1 GB of file storage; archive batches that have finished placements.
//
// It is a DRY RUN unless you add --confirm. Always take a backup first:
//   node --env-file=.env.local scripts/backup.mjs --files --out D:\Backups
//   node --env-file=.env.local scripts/archive-batch.mjs 2024            (shows what would be deleted)
//   node --env-file=.env.local scripts/archive-batch.mjs 2024 --confirm  (deletes the files)
import { createClient } from "@supabase/supabase-js";

const year = Number(process.argv[2]);
const confirm = process.argv.includes("--confirm");
if (!Number.isInteger(year) || year < 2000) {
  console.error("Usage: node --env-file=.env.local scripts/archive-batch.mjs <batch year> [--confirm]");
  process.exit(1);
}
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: students, error } = await sb.from("students").select("id, reg_no, photo_path, resume_path").eq("batch_year", year);
if (error) throw error;
const photos = students.filter((s) => s.photo_path);
const resumes = students.filter((s) => s.resume_path);
console.log(`Batch ${year}: ${students.length} students, ${photos.length} photos, ${resumes.length} resumes.`);
if (!confirm) { console.log("Dry run only. Nothing deleted. Add --confirm to delete these files."); process.exit(0); }

for (const [bucket, list, col] of [["photos", photos, "photo_path"], ["resumes", resumes, "resume_path"]]) {
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const { error: e } = await sb.storage.from(bucket).remove(chunk.map((s) => s[col]));
    if (e) throw e;
    await sb.from("students").update({ [col]: null }).in("id", chunk.map((s) => s.id));
  }
}
await sb.from("audit_log").insert({ action: "batch_files_archived", entity: "students", details: { batch_year: year, photos: photos.length, resumes: resumes.length } });
console.log("Done. Files deleted and paths cleared.");
