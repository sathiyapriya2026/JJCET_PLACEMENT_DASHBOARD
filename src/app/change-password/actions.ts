"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function changePassword(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (pw.length < 8) redirect("/change-password?error=short");
  if (pw !== confirm) redirect("/change-password?error=mismatch");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) redirect("/change-password?error=failed");

  const admin = createAdminClient();
  await admin.from("profiles").update({ must_change_password: false }).eq("id", user.id);
  await admin.from("audit_log").insert({ actor_id: user.id, action: "password_changed", entity: "profile", entity_id: user.id });
  redirect("/");
}
