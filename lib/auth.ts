import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ApiException } from "@/lib/http";
import type { DepartmentRef, Role, User } from "@/lib/types";

export type Session = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  user: User;
  mustChangePassword: boolean;
};

type ProfileRow = {
  id: string;
  role: Role;
  full_name: string;
  email: string;
  must_change_password: boolean;
  department: DepartmentRef | null;
};

/** Loads the User shape from spec.md for a verified auth user id. */
export async function loadUser(supabase: Session["supabase"], userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, must_change_password, department:departments(id, code, name)")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
  if (!profile) return null;

  let studentId: string | null = null;
  if (profile.role === "student") {
    const { data: student } = await supabase.from("students").select("id").eq("profile_id", userId).maybeSingle();
    studentId = student?.id ?? null;
  }

  const user: User = {
    id: profile.id,
    role: profile.role,
    name: profile.full_name,
    email: profile.email,
    department: profile.department,
    student_id: studentId,
  };
  return { user, mustChangePassword: profile.must_change_password };
}

/**
 * First call in every handler. Verifies the session cookie and loads the
 * profile. Throws UNAUTHENTICATED, or PASSWORD_CHANGE_REQUIRED unless the
 * endpoint is one a user may call before changing the generated password.
 */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}): Promise<Session> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) throw new ApiException("UNAUTHENTICATED", "Please log in.");

  const loaded = await loadUser(supabase, userId);
  if (!loaded) throw new ApiException("UNAUTHENTICATED", "Your account is not set up. Contact the placement cell.");

  if (loaded.mustChangePassword && !opts.allowPasswordChange) {
    throw new ApiException("PASSWORD_CHANGE_REQUIRED", "Please change your password first.");
  }
  return { supabase, ...loaded };
}

/** requireUser plus a role check. Staff are always tied to their own department. */
export async function requireRole(...roles: Role[]): Promise<Session> {
  const session = await requireUser();
  if (!roles.includes(session.user.role)) {
    throw new ApiException("FORBIDDEN", "You do not have access to this.");
  }
  if (session.user.role === "staff" && !session.user.department) {
    throw new ApiException("FORBIDDEN", "Your staff account has no department. Contact the admin.");
  }
  return session;
}
