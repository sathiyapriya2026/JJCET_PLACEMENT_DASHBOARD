import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "staff" | "student";
export type Profile = {
  id: string;
  role: Role;
  department_id: string | null;
  full_name: string;
  must_change_password: boolean;
  /** Main admin. Absent until migration 0006 is applied, when every admin is treated as a main admin. */
  is_super?: boolean;
};

export const isSuperAdmin = (p: Profile) => p.role === "admin" && p.is_super !== false;

export const home = (role: Role) => `/${role}`;

/** Returns the signed-in profile or redirects. Enforces role and first-login password change. */
export async function requireProfile(role?: Role): Promise<Profile> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) redirect("/login?error=noprofile");
  if (profile.must_change_password) redirect("/change-password");
  if (role && profile.role !== role) redirect(home(profile.role));
  return profile;
}

/** For pages and actions shared by several roles. Returns the profile or redirects. */
export async function requireAnyRole(roles: Role[]): Promise<Profile> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) redirect("/login?error=noprofile");
  if (profile.must_change_password) redirect("/change-password");
  if (!roles.includes(profile.role)) redirect(home(profile.role));
  return profile;
}

/** Pages and actions only the main admin may use: sub admin management and the audit log. */
export async function requireSuperAdmin(): Promise<Profile> {
  const me = await requireProfile("admin");
  if (!isSuperAdmin(me)) redirect("/admin");
  return me;
}
