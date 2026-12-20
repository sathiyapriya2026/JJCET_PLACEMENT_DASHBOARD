import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const WINDOW_MINUTES = 15;
const MAX_PER_USERNAME = 5;
const MAX_PER_IP = 30;

export function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip");
}

/** True when this username or IP has too many failed logins in the window. */
export async function isLoginBlocked(username: string, ip: string | null): Promise<boolean> {
  const db = createAdminClient();
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const byUser = await db
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("username", username)
    .gte("created_at", since);
  if ((byUser.count ?? 0) >= MAX_PER_USERNAME) return true;
  if (!ip) return false;
  const byIp = await db
    .from("login_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("created_at", since);
  return (byIp.count ?? 0) >= MAX_PER_IP;
}

export async function recordFailedLogin(username: string, ip: string | null) {
  await createAdminClient().from("login_attempts").insert({ username, ip });
}

export async function clearFailedLogins(username: string) {
  await createAdminClient().from("login_attempts").delete().eq("username", username);
}
