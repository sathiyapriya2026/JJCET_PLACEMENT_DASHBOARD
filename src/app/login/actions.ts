"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const WINDOW_MIN = 15;
const MAX_PER_USER = 5;
const MAX_PER_IP = 30;

// Students sign in with their reg no; it maps to a synthetic email.
const toEmail = (id: string) => {
  const v = id.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@students.local`;
};

async function tooManyAttempts(username: string, ip: string) {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const db = createAdminClient();
  const [u, i] = await Promise.all([
    db.from("login_attempts").select("*", { count: "exact", head: true }).eq("username", username).gte("created_at", since),
    db.from("login_attempts").select("*", { count: "exact", head: true }).eq("ip", ip).gte("created_at", since),
  ]);
  return (u.count ?? 0) >= MAX_PER_USER || (i.count ?? 0) >= MAX_PER_IP;
}

export async function login(formData: FormData) {
  const email = toEmail(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (await tooManyAttempts(email, ip)) redirect("/login?error=locked");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await createAdminClient().from("login_attempts").insert({ username: email, ip });
    redirect("/login?error=invalid");
  }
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
