"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";

export async function changePassword(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (pw.length < 8) redirect("/change-password?error=short");
  if (pw !== confirm) redirect("/change-password?error=mismatch");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Clear the flag first: if this fails the old password still works and nothing is half-done.
  const { error: flagErr } = await createAdminClient()
    .from("profiles").update({ must_change_password: false }).eq("id", user.id);
  if (flagErr) {
    console.error("[change-password] flag update failed:", flagErr.message);
    redirect("/change-password?error=failed");
  }

  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) {
    // Put the flag back so the user is still forced to change the password.
    const { error: restoreErr } = await createAdminClient()
      .from("profiles").update({ must_change_password: true }).eq("id", user.id);
    if (restoreErr) console.error("[change-password] could not restore must_change_password:", user.id, restoreErr.message);
    redirect("/change-password?error=failed");
  }
  await logAudit({ actor_id: user.id, action: "password_changed", entity: "profile", entity_id: user.id });
  redirect("/");
}
