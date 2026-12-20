"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function saveDepartment(formData: FormData) {
  const me = await requireProfile("admin");
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const name = String(formData.get("name") ?? "").trim();
  const hod_name = String(formData.get("hod_name") ?? "").trim() || null;
  const hod_email = String(formData.get("hod_email") ?? "").trim() || null;
  if (!code || !name) redirect("/admin/departments?error=required");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("departments")
    .upsert({ code, name, hod_name, hod_email }, { onConflict: "code" })
    .select("id")
    .single();
  if (error) redirect("/admin/departments?error=failed");
  await createAdminClient().from("audit_log").insert({
    actor_id: me.id, action: "department_saved", entity: "department", entity_id: data.id, details: { code, name },
  });
  revalidatePath("/admin/departments");
  redirect("/admin/departments?ok=1");
}
