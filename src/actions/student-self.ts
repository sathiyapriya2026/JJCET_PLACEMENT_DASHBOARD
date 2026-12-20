"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { EDITABLE_FIELDS } from "@/lib/students";

const KB = 1024;
const safe = (s: string) => s.trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");

async function myStudent() {
  const me = await requireProfile("student");
  const db = createAdminClient();
  const { data: s } = await db.from("students").select("*").eq("user_id", me.id).single();
  if (!s) redirect("/student?error=nostudent");
  return { me, db, s };
}

function startsWith(buf: Uint8Array, sig: number[]) {
  return sig.every((b, i) => buf[i] === b);
}

export async function uploadPhoto(formData: FormData) {
  const { me, db, s } = await myStudent();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) redirect("/student?error=nofile");
  // Re-checked here: the browser check is only a convenience.
  if (file.size < 20 * KB || file.size > 50 * KB) redirect("/student?error=photosize");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]);
  const jpg = startsWith(bytes, [0xff, 0xd8, 0xff]);
  if (!png && !jpg) redirect("/student?error=phototype");

  const path = `${s.reg_no}.${png ? "png" : "jpg"}`;
  const { error } = await db.storage.from("photos").upload(path, bytes, { upsert: true, contentType: png ? "image/png" : "image/jpeg" });
  if (error) { console.error("[photo]", error.message); redirect("/student?error=upload"); }
  if (s.photo_path && s.photo_path !== path) await db.storage.from("photos").remove([s.photo_path]);
  await db.from("students").update({ photo_path: path, updated_at: new Date().toISOString() }).eq("id", s.id);
  await logAudit({ actor_id: me.id, action: "photo_uploaded", entity: "student", entity_id: s.id });
  revalidatePath("/student");
  redirect("/student?ok=photo");
}

export async function uploadResume(formData: FormData) {
  const { me, db, s } = await myStudent();
  const file = formData.get("resume");
  if (!(file instanceof File) || file.size === 0) redirect("/student?error=nofile");
  if (file.size < 300 * KB || file.size > 500 * KB) redirect("/student?error=resumesize");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) redirect("/student?error=resumetype"); // %PDF

  const { data: dept } = await db.from("departments").select("code").eq("id", s.department_id).single();
  // The file is renamed to Name_RegNo_Department.pdf from the student's own record, so it cannot be mistyped.
  const path = `${s.reg_no}/${safe(s.name)}_${s.reg_no}_${safe(dept?.code ?? "")}.pdf`;
  const { error } = await db.storage.from("resumes").upload(path, bytes, { upsert: true, contentType: "application/pdf" });
  if (error) { console.error("[resume]", error.message); redirect("/student?error=upload"); }
  if (s.resume_path && s.resume_path !== path) await db.storage.from("resumes").remove([s.resume_path]);
  await db.from("students").update({ resume_path: path, updated_at: new Date().toISOString() }).eq("id", s.id);
  await logAudit({ actor_id: me.id, action: "resume_uploaded", entity: "student", entity_id: s.id });
  revalidatePath("/student");
  redirect("/student?ok=resume");
}

export async function createEditRequest(formData: FormData) {
  const { me, db, s } = await myStudent();
  const field = String(formData.get("field") ?? "");
  const value = String(formData.get("value") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const def = EDITABLE_FIELDS[field];
  if (!def) redirect("/student?error=badfield");
  const parsed = def.parse(value);
  if (!parsed.ok) redirect(`/student?error=${encodeURIComponent(parsed.error)}`);

  const { count } = await db.from("edit_requests").select("*", { count: "exact", head: true })
    .eq("student_id", s.id).eq("field", field).eq("status", "pending");
  if (count) redirect("/student?error=pending");

  const old = (s as Record<string, unknown>)[field];
  const { data: row, error } = await db.from("edit_requests").insert({
    student_id: s.id, field, old_value: old == null ? null : String(old), new_value: value, note,
  }).select("id").single();
  if (error) redirect("/student?error=upload");
  await logAudit({ actor_id: me.id, action: "edit_requested", entity: "edit_request", entity_id: row.id, details: { field } });
  revalidatePath("/student");
  redirect("/student?ok=request");
}
