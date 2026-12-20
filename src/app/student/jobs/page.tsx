import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { applyToJob } from "@/actions/apply";

const errs: Record<string, string> = {
  noteligible: "You are not eligible for that job.", closed: "The last date to apply has passed.",
  failed: "Could not record your application. Try again.", nostudent: "No student record is linked to your login.",
};

export default async function StudentJobs({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("student");
  const { ok, error } = await searchParams;
  const supabase = await createClient(); // RLS returns only the jobs this student is eligible for
  const [{ data: jobs }, { data: apps }] = await Promise.all([
    supabase.from("jobs").select("id, title, company, description, apply_link, deadline").order("created_at", { ascending: false }),
    supabase.from("applications").select("job_id, status"),
  ]);
  const mine = new Map(apps?.map((a) => [a.job_id, a.status]));
  return (
    <>
      <h1>Jobs for you</h1>
      {ok && <div className="msg ok">Application recorded.</div>}
      {error && <div className="msg err">{errs[error] ?? error}</div>}
      {jobs?.map((j) => {
        const closed = !!j.deadline && new Date(j.deadline) < new Date();
        const status = mine.get(j.id);
        return (
          <div className="card" key={j.id}>
            <h2>{j.title} · {j.company}</h2>
            <p style={{ color: "var(--muted)", fontSize: 13 }}>Last date: {j.deadline ? new Date(j.deadline).toLocaleDateString("en-IN") : "not set"}</p>
            <p style={{ whiteSpace: "pre-wrap" }}>{j.description}</p>
            {status ? (
              <p>Your application status: <span className={`pill ${status}`}>{status}</span></p>
            ) : closed ? (
              <p style={{ color: "var(--err)" }}>Applications closed.</p>
            ) : (
              <form action={applyToJob}>
                <input type="hidden" name="id" value={j.id} />
                <button type="submit" style={{ margin: 0 }}>{j.apply_link ? "Apply (opens the company link)" : "Apply"}</button>
              </form>
            )}
          </div>
        );
      })}
      {!jobs?.length && <div className="card">No jobs match your profile right now.</div>}
    </>
  );
}
