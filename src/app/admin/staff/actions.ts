"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { defaultPassword } from "@/lib/defaults";

export async function createStaff(formData: FormData) {
  const me = await requireProfile("admin");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const department_id = String(formData.get("department_id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email || !full_name || !department_id || password.length < 8) redirect("/admin/staff?error=invalid");

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) redirect("/admin/staff?error=exists");

  const { error: pErr } = await admin.from("profiles").insert({
    id: data.user.id, role: "staff", department_id, full_name, must_change_password: true,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // roll back the orphan auth user
    redirect("/admin/staff?error=failed");
  }
  const audited = await logAudit({ actor_id: me.id, action: "staff_created", entity: "profile", entity_id: data.user.id, details: { email, department_id } });
  revalidatePath("/admin/staff");
  redirect(audited ? "/admin/staff?ok=1" : "/admin/staff?error=audit");
}

export async function resetStaffPassword(formData: FormData) {
  const me = await requireProfile("admin");
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/admin/staff?error=invalid");
  const password = defaultPassword(); // every reset gives the default; the user must change it at next login

  const admin = createAdminClient();
  // Only staff accounts: an admin must never be able to reset another admin's password.
  const { data: target } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
  if (target?.role !== "staff") redirect("/admin/staff?error=invalid");
  // Force-change first: if this fails, the old password is still untouched.
  const { error: flagErr } = await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
  if (flagErr) redirect("/admin/staff?error=failed");

  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) redirect("/admin/staff?error=failed");

  // End every existing session so a stolen session cannot outlive the reset.
  const { error: revokeErr } = await admin.rpc("revoke_user_sessions", { uid: id });
  if (revokeErr) console.error("[reset] session revoke failed:", revokeErr.message);

  const audited = await logAudit({ actor_id: me.id, action: "password_reset", entity: "profile", entity_id: id });
  if (revokeErr) redirect("/admin/staff?error=sessions");
  redirect(audited ? "/admin/staff?ok=1" : "/admin/staff?error=audit");
}
