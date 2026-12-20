import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminHome() {
  await requireProfile("admin");
  const supabase = await createClient();
  const [{ count: depts }, { count: staff }] = await Promise.all([
    supabase.from("departments").select("*", { count: "exact", head: true }),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "staff"),
  ]);
  return (
    <>
      <h1>Admin</h1>
      <div className="grid">
        <div className="card"><h2>{depts ?? 0}</h2>Departments</div>
        <div className="card"><h2>{staff ?? 0}</h2>Staff accounts</div>
      </div>
      <p>Students, jobs and emails arrive in the next phases.</p>
    </>
  );
}
