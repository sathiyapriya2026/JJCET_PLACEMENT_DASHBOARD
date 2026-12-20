import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { studentLoginDomain } from "@/lib/env";
import type { Role } from "@/lib/types";

/** Turns what the user typed into the Supabase auth email. Reg nos map to the hidden student address. */
export function loginEmailFor(username: string): string {
  const value = username.trim().toLowerCase();
  if (value.includes("@")) return value;
  return `${value.replace(/[^a-z0-9]/g, "")}@${studentLoginDomain()}`;
}

/**
 * Sets a new password and the flags the proxy reads from app_metadata.
 * Used for password resets (must change = true).
 */
export async function setPasswordAndFlags(userId: string, role: Role, password: string, mustChange: boolean) {
  const db = createAdminClient();
  const { error } = await db.auth.admin.updateUserById(userId, {
    password,
    app_metadata: { role, must_change_password: mustChange },
  });
  if (error) throw new Error("Could not update the auth user.");
  const { error: profileError } = await db.from("profiles").update({ must_change_password: mustChange }).eq("id", userId);
  if (profileError) throw new Error("Could not update the profile.");
}
