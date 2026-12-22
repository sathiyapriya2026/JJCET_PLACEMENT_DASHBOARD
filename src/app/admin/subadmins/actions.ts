"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { defaultPassword } from "@/lib/defaults";

const BACK = "/admin/subadmins";

export async function createSubAdmin(formData: FormData) {
  const me = await requireSuperAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !full_name || password.length < 8) redirect(`${BACK}?error=invalid`);

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) redirect(`${BACK}?error=exists`);

  const { error: pErr } = await admin.from("profiles").insert({
    id: data.user.id, role: "admin", is_super: false, full_name, must_change_password: true,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id); // roll back the orphan login
    console.error("[subadmin] profile insert failed:", pErr.message);
    redirect(`${BACK}?error=${/is_super/.test(pErr.message) ? "migration" : "failed"}`);
  }
  const audited = await logAudit({ actor_id: me.id, action: "subadmin_created", entity: "profile", entity_id: data.user.id, details: { email } });
  revalidatePath(BACK);
  redirect(audited ? `${BACK}?ok=1` : `${BACK}?error=audit`);
}

/** Loads the target and makes sure it really is a sub admin, so these actions can never touch a main admin. */
async function subAdminTarget(id: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("id, role, is_super").eq("id", id).maybeSingle();
  if (!data || data.role !== "admin" || data.is_super !== false) redirect(`${BACK}?error=invalid`);
  return admin;
}

export async function resetSubAdminPassword(formData: FormData) {
  const me = await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  const admin = await subAdminTarget(id);

  // Force-change first: if this fails, the old password is still untouched.
  const { error: flagErr } = await admin.from("profiles").update({ must_change_password: true }).eq("id", id);
  if (flagErr) redirect(`${BACK}?error=failed`);
  const { error } = await admin.auth.admin.updateUserById(id, { password: defaultPassword() });
  if (error) redirect(`${BACK}?error=failed`);
  const { error: revokeErr } = await admin.rpc("revoke_user_sessions", { uid: id });
  if (revokeErr) console.error("[subadmin reset] session revoke failed:", revokeErr.message);

  const audited = await logAudit({ actor_id: me.id, action: "password_reset", entity: "profile", entity_id: id });
  redirect(revokeErr ? `${BACK}?error=sessions` : audited ? `${BACK}?ok=1` : `${BACK}?error=audit`);
}

export async function removeSubAdmin(formData: FormData) {
  const me = await requireSuperAdmin();
  const id = String(formData.get("id") ?? "");
  const admin = await subAdminTarget(id);
  const { data: u } = await admin.auth.admin.getUserById(id);
  const { error } = await admin.auth.admin.deleteUser(id); // the profile row goes with it
  if (error) redirect(`${BACK}?error=failed`);
  const audited = await logAudit({ actor_id: me.id, action: "subadmin_removed", entity: "profile", entity_id: id, details: { email: u.user?.email } });
  revalidatePath(BACK);
  redirect(audited ? `${BACK}?ok=1` : `${BACK}?error=audit`);
}
