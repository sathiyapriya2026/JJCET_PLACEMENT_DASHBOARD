import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eligibleStudents, criteriaOf } from "@/lib/eligibility";
import { queueStats, smtpConfigured } from "@/lib/mail";
import { queueJobEmails, retryFailedEmails } from "@/actions/jobs";
import { queueApplicantList } from "@/actions/apply";
import SendEmails from "@/components/SendEmails";
import ApplicantsTable from "@/components/ApplicantsTable";

// Sending mail runs as a server action under this page, so allow the full Hobby-plan limit.
export const maxDuration = 60;

export default async function JobDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("admin");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: job } = await supabase.from("jobs").select("*").eq("id", id).maybeSingle();
  if (!job) notFound();
  const c = criteriaOf(job);
  const [{ data: depts }, eligible, stats] = await Promise.all([
    supabase.from("departments").select("id, code"),
    eligibleStudents(createAdminClient(), c),
    queueStats(id),
  ]);
  const names = c.department_ids?.map((d) => depts?.find((x) => x.id === d)?.code).filter(Boolean).join(", ");
  const rules = c.send_to_all ? "All students" : [
    c.batch_years && `Batch ${c.batch_years.join(", ")}`, names && `Depts ${names}`,
    c.min_cgpa != null && `CGPA ≥ ${c.min_cgpa}`, c.max_standing_arrears != null && `Standing arrears ≤ ${c.max_standing_arrears}`,
    c.max_history_arrears != null && `History arrears ≤ ${c.max_history_arrears}`,
  ].filter(Boolean).join(" · ");

  return (
    <>
      <p><Link href="/admin/jobs">← Jobs</Link></p>
      <h1>{job.title} · {job.company}</h1>
      {ok === "queued" && <div className="msg ok">Emails queued. Use “Send queued emails” to send them.</div>}
      {error === "alreadyqueued" && <div className="msg err">Emails for this job were already queued.</div>}
      {ok === "listqueued" && <div className="msg ok">Applicant list queued for the HODs, staff and admins. Use “Send queued emails” to send it.</div>}
      {error === "noapplicants" && <div className="msg err">There are no applicants yet, so there is no list to send.</div>}
      <div className="card">
        <table><tbody>
          <tr><th style={{ width: 160 }}>Eligibility</th><td>{rules}{c.include_inactive && " · incl. placed/opted-out"}</td></tr>
          <tr><th>Eligible students</th><td>{eligible.length}</td></tr>
          <tr><th>Last date</th><td>{job.deadline ? new Date(job.deadline).toLocaleDateString("en-IN") : "-"}</td></tr>
          <tr><th>Apply link</th><td>{job.apply_link ?? "-"}</td></tr>
          <tr><th>Description</th><td style={{ whiteSpace: "pre-wrap" }}>{job.description ?? "-"}</td></tr>
        </tbody></table>
      </div>
      <div className="card">
        <h2>Emails</h2>
        {!smtpConfigured() && <div className="msg err">SMTP is not configured yet (SMTP_HOST, SMTP_USER, SMTP_PASS in .env.local). Mails can be queued but not sent.</div>}
        <p>Pending <strong>{stats.pending}</strong> · Sent <strong>{stats.sent}</strong> · Failed <strong>{stats.failed}</strong></p>
        {!job.emails_queued_at ? (
          <form action={queueJobEmails}>
            <input type="hidden" name="id" value={job.id} />
            <p style={{ color: "var(--muted)", fontSize: 13 }}>Queues one email each for the {eligible.length} eligible students, the HODs and the staff of the targeted departments. Check your college’s daily send limit first.</p>
            <button type="submit">Queue emails for {eligible.length} students</button>
          </form>
        ) : null}
        {(job.emails_queued_at || stats.pending > 0) && <SendEmails pending={stats.pending} />}
        {stats.failed > 0 && (
          <form action={retryFailedEmails}><input type="hidden" name="id" value={job.id} /><button type="submit" style={{ background: "var(--muted)" }}>Retry {stats.failed} failed</button></form>
        )}
      </div>
      <div className="card">
        <h2>Send applicant list</h2>
        <p style={{ color: "var(--muted)", fontSize: 13 }}>Emails the current applicants to each department&apos;s HOD and staff (their own department only) and the full list to every admin. You can send it again later, for example after the deadline.</p>
        <form action={queueApplicantList}>
          <input type="hidden" name="id" value={job.id} />
          <button type="submit">Queue applicant list emails</button>
        </form>
      </div>
      <ApplicantsTable jobId={job.id} />
    </>
  );
}
