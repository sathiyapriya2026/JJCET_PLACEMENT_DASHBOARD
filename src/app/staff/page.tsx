import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function StaffHome() {
  const me = await requireProfile("staff");
  const supabase = await createClient(); // RLS: department only
  const c = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const [students, placed, pending, jobs] = await Promise.all([
    c(supabase.from("students").select("*", { count: "exact", head: true })),
    c(supabase.from("students").select("*", { count: "exact", head: true }).eq("status", "placed")),
    c(supabase.from("edit_requests").select("*", { count: "exact", head: true }).eq("status", "pending")),
    c(supabase.from("jobs").select("*", { count: "exact", head: true })),
  ]);
  return (
    <>
      <h1>Welcome, {me.full_name}</h1>
      <div className="grid">
        <div className="card"><h2>{students}</h2><Link href="/staff/students">Students</Link></div>
        <div className="card"><h2>{placed}</h2>Placed</div>
        <div className="card"><h2>{pending}</h2><Link href="/staff/requests">Pending edit requests</Link></div>
        <div className="card"><h2>{jobs}</h2><Link href="/staff/jobs">Jobs</Link></div>
      </div>
    </>
  );
}
