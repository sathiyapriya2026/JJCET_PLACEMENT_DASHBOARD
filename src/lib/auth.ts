import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "staff" | "student";
export type Profile = {
  id: string;
  role: Role;
  department_id: string | null;
  full_name: string;
  must_change_password: boolean;
};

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
