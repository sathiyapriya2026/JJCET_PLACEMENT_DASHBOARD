"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";

const company = (fd: FormData) => String(fd.get("company") ?? "").trim().replace(/\s+/g, " ");
/** Package in LPA: required, a positive number. */
const pkg = (fd: FormData) => {
  const n = Number(String(fd.get("package_lpa") ?? "").trim());
  return Number.isFinite(n) && n > 0 && n < 1000 ? Math.round(n * 100) / 100 : null;
};
const back = (id: string, q: string) => redirect(`/admin/students/${id}/offers?${q}`);

function done(id: string) {
  revalidatePath(`/admin/students/${id}/offers`);
  revalidatePath("/admin");
  revalidatePath("/admin/students");
}

export async function addOffer(formData: FormData) {
  const me = await requireProfile("admin");
  const student_id = String(formData.get("student_id") ?? "");
  const name = company(formData);
  const package_lpa = pkg(formData);
  if (!student_id || !name || name.length > 120) back(student_id, "error=invalid");
  if (package_lpa == null) back(student_id, "error=package");
  const db = createAdminClient();
  const { error } = await db.from("student_offers").insert({ student_id, company: name, package_lpa, created_by: me.id });
  if (error) { console.error("[offers] add failed:", error.message); back(student_id, `error=${/student_offers|package_lpa/.test(error.message) ? "migration" : "failed"}`); }
  await logAudit({ actor_id: me.id, action: "offer_added", entity: "student", entity_id: student_id, details: { company: name, package_lpa } });
  done(student_id);
  back(student_id, "ok=added");
}

export async function updateOffer(formData: FormData) {
  const me = await requireProfile("admin");
  const student_id = String(formData.get("student_id") ?? "");
  const id = String(formData.get("id") ?? "");
  const name = company(formData);
  const package_lpa = pkg(formData);
  if (!id || !name || name.length > 120) back(student_id, "error=invalid");
  if (package_lpa == null) back(student_id, "error=package");
  const { error } = await createAdminClient().from("student_offers").update({ company: name, package_lpa }).eq("id", id).eq("student_id", student_id);
  if (error) back(student_id, `error=${/package_lpa/.test(error.message) ? "migration" : "failed"}`);
  await logAudit({ actor_id: me.id, action: "offer_changed", entity: "student", entity_id: student_id, details: { company: name, package_lpa } });
  done(student_id);
  back(student_id, "ok=saved");
}

export async function removeOffer(formData: FormData) {
  const me = await requireProfile("admin");
  const student_id = String(formData.get("student_id") ?? "");
  const id = String(formData.get("id") ?? "");
  if (!id) back(student_id, "error=invalid");
  const db = createAdminClient();
  const { data: row } = await db.from("student_offers").select("company").eq("id", id).eq("student_id", student_id).maybeSingle();
  const { error } = await db.from("student_offers").delete().eq("id", id).eq("student_id", student_id);
  if (error) back(student_id, "error=failed");
  await logAudit({ actor_id: me.id, action: "offer_removed", entity: "student", entity_id: student_id, details: { company: row?.company } });
  done(student_id);
  back(student_id, "ok=removed");
}
