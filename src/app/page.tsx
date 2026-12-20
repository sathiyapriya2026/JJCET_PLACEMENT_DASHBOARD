import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { home, type Role } from "@/lib/auth";

export default async function Index() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("profiles").select("role, must_change_password").eq("id", user.id).single();
  if (!data) redirect("/login?error=noprofile");
  if (data.must_change_password) redirect("/change-password");
  redirect(home(data.role as Role));
}
