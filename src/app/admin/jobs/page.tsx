import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function Jobs({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams;
  const supabase = await createClient();
  // The access check runs alongside the query; the page redirects before showing anything if it fails.
  const [, { data: jobs }] = await Promise.all([
    requireProfile("admin"),
    supabase.from("jobs").select("id, title, company, deadline, emails_queued_at, created_at").order("created_at", { ascending: false }),
  ]);
  return (
    <>
      <h1>Jobs</h1>
      {ok === "deleted" && <div className="msg ok">Job deleted.</div>}
      <p><Link href="/admin/jobs/new"><button type="button">Post a job</button></Link></p>
      <div className="card">
        <table>
          <thead><tr><th>Company</th><th>Role</th><th>Last date</th><th>Emails</th><th>Edit</th></tr></thead>
          <tbody>
            {jobs?.map((j) => (
              <tr key={j.id}>
                <td><Link href={`/admin/jobs/${j.id}`}>{j.company}</Link></td><td>{j.title}</td>
                <td>{j.deadline ? new Date(j.deadline).toLocaleDateString("en-IN") : "-"}</td>
                <td>{j.emails_queued_at ? "Queued" : "Not sent"}</td>
                <td><Link href={`/admin/jobs/${j.id}/edit`}>Edit</Link></td>
              </tr>
            ))}
            {!jobs?.length && <tr><td colSpan={5}>No jobs yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
