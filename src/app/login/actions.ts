"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Students sign in with their reg no; it maps to a synthetic email.
const toEmail = (id: string) => {
  const v = id.trim().toLowerCase();
  return v.includes("@") ? v : `${v}@students.local`;
};

export async function login(formData: FormData) {
  const id = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: toEmail(id), password });
  if (error) redirect("/login?error=invalid");
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
