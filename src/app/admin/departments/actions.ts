"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

export async function saveDepartment(formData: FormData) {
  const me = await requireProfile("admin");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const hod_name = String(formData.get("hod_name") ?? "").trim();
  const hod_email = String(formData.get("hod_email") ?? "").trim();
  const branch_code = String(formData.get("branch_code") ?? "").trim();
  if (!code || !name) redirect("/admin/departments?error=required");
  if (branch_code && !/^\d{3}$/.test(branch_code)) redirect("/admin/departments?error=branch");

  // Only write HOD fields that were actually typed, so an update never wipes existing HOD details.
  const row: { code: string; name: string; hod_name?: string; hod_email?: string; branch_code?: string } = { code, name };
  if (branch_code) row.branch_code = branch_code;
  if (hod_name) row.hod_name = hod_name;
  if (hod_email) row.hod_email = hod_email;

  const supabase = await createClient();
  const { data, error } = await supabase.from("departments").upsert(row, { onConflict: "code" }).select("id").single();
  if (error) redirect("/admin/departments?error=failed");
  await logAudit({ actor_id: me.id, action: "department_saved", entity: "department", entity_id: data.id, details: { code, name } });
  revalidatePath("/admin/departments");
  redirect("/admin/departments?ok=1");
}
