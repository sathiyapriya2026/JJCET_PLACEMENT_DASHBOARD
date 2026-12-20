import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function StaffJobs() {
  await requireProfile("staff");
  const supabase = await createClient();
  const { data: jobs } = await supabase.from("jobs").select("id, title, company, deadline").order("created_at", { ascending: false });
  return (
    <>
      <h1>Jobs</h1>
      <div className="card">
        <table>
          <thead><tr><th>Company</th><th>Role</th><th>Last date</th></tr></thead>
          <tbody>
            {jobs?.map((j) => (
              <tr key={j.id}><td><Link href={`/staff/jobs/${j.id}`}>{j.company}</Link></td><td>{j.title}</td><td>{j.deadline ? new Date(j.deadline).toLocaleDateString("en-IN") : "-"}</td></tr>
            ))}
            {!jobs?.length && <tr><td colSpan={3}>No jobs yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
