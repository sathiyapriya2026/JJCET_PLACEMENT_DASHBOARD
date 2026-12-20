"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const WINDOW_MIN = 15;
const MAX_PER_USER = 5;
// Per-IP limit counts DISTINCT usernames tried, so a shared college lab IP is not locked out by
// ordinary typos, only by one source guessing many accounts.
const MAX_USERNAMES_PER_IP = 15;

/*
 * Known trade-off: anyone who knows a username can lock it for 15 minutes with 5 bad attempts.
 * Accepted for now; an admin can reset the password, and lockouts expire on their own.
 */

// Students sign in with their reg no; it maps to a synthetic email.
const toEmail = (id: string) => {
  const v = id.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@students.local`;
};

type Verdict = "ok" | "locked" | "unavailable";

// Records this attempt FIRST, then counts, so parallel requests cannot all slip under the limit.
async function recordAndCheck(username: string, ip: string): Promise<Verdict> {
  const db = createAdminClient();
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();

  const { error: insErr } = await db.from("login_attempts").insert({ username, ip });
  if (insErr) {
    // Fail closed: if the table is missing (migration 0003 not applied) do not silently disable the limit.
    console.error("[login] rate-limit insert failed:", insErr.message);
    return "unavailable";
  }
  const [u, i] = await Promise.all([
    db.from("login_attempts").select("*", { count: "exact", head: true }).eq("username", username).gte("created_at", since),
    db.from("login_attempts").select("username").eq("ip", ip).gte("created_at", since).limit(500),
  ]);
  if (u.error || i.error) {
    console.error("[login] rate-limit query failed:", (u.error ?? i.error)?.message);
    return "unavailable";
  }
  if ((u.count ?? 0) > MAX_PER_USER) return "locked";
  if (new Set(i.data.map((r) => r.username)).size > MAX_USERNAMES_PER_IP) return "locked";
  return "ok";
}

export async function login(formData: FormData) {
  const email = toEmail(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  const verdict = await recordAndCheck(email, ip);
  if (verdict !== "ok") redirect(`/login?error=${verdict}`);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=invalid");

  // Success: forget this user's earlier failures and prune old rows.
  const db = createAdminClient();
  await db.from("login_attempts").delete().eq("username", email);
  await db.from("login_attempts").delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
