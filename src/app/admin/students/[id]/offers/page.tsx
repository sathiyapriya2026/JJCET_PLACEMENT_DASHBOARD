import { notFound } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmForm } from "@/components/ConfirmForm";
import { addOffer, removeOffer, updateOffer } from "./actions";

const MESSAGES: Record<string, string> = {
  added: "Offer added.", saved: "Offer saved.", removed: "Offer removed.",
  invalid: "Enter a company name (up to 120 characters).",
  failed: "Something went wrong. Try again.",
  migration: "Run migration 0007_student_offers.sql in the Supabase SQL Editor first, then try again.",
};

export default async function EditOffers({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("admin");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("id, reg_no, name").eq("id", id).maybeSingle();
  if (!student) notFound();
  const [{ data: manual }, { data: fromJobs }] = await Promise.all([
    supabase.from("student_offers").select("id, company").eq("student_id", id).order("created_at"),
    supabase.from("applications").select("id, jobs(company, title)").eq("student_id", id).eq("status", "selected"),
  ]);
  const jobOffers = (fromJobs ?? []).map((a) => {
    const j = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
    return { id: a.id, label: j ? `${j.company} (${j.title})` : "Unknown job" };
  });
  const total = (manual?.length ?? 0) + jobOffers.length;
  const msg = (ok && MESSAGES[ok]) || (error && MESSAGES[error]);

  return (
    <>
      <p><Link href={`/admin/students?q=${student.reg_no}`}>← Students</Link></p>
      <h1>Offers: {student.name}</h1>
      <p style={{ color: "var(--muted)", marginTop: -8 }}>{student.reg_no} · {total} {total === 1 ? "offer" : "offers"} in total</p>
      {msg && <div className={`msg ${error ? "err" : "ok"}`} role={error ? "alert" : "status"}>{msg}</div>}

      <div className="card">
        <h2>Add an offer</h2>
        <form action={addOffer} style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
          <input type="hidden" name="student_id" value={student.id} />
          <div style={{ flex: "1 1 260px" }}>
            <label htmlFor="company">Company</label>
            <input id="company" name="company" maxLength={120} required />
          </div>
          <button type="submit" style={{ margin: 0 }}>Add offer</button>
        </form>
        <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 0 }}>One row is one offer. Add the same company again if the student holds more than one offer from it.</p>
      </div>

      <div className="card">
        <h2>Offers entered here</h2>
        <table>
          <thead><tr><th>Company</th><th>Actions</th></tr></thead>
          <tbody>
            {manual?.map((o) => (
              <tr key={o.id}>
                <td>
                  <form action={updateOffer} id={`f-${o.id}`} style={{ display: "flex", gap: 8 }}>
                    <input type="hidden" name="student_id" value={student.id} />
                    <input type="hidden" name="id" value={o.id} />
                    <input name="company" defaultValue={o.company} maxLength={120} required aria-label="Company" />
                    <button type="submit" style={{ margin: 0 }}>Save</button>
                  </form>
                </td>
                <td>
                  <ConfirmForm action={removeOffer} message={`Remove the ${o.company} offer?`}>
                    <input type="hidden" name="student_id" value={student.id} />
                    <input type="hidden" name="id" value={o.id} />
                    <button type="submit" style={{ margin: 0, background: "var(--err)" }}>Remove</button>
                  </ConfirmForm>
                </td>
              </tr>
            ))}
            {!manual?.length && <tr><td colSpan={2}>None yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {jobOffers.length > 0 && (
        <div className="card">
          <h2>Offers from job applications</h2>
          <p style={{ color: "var(--muted)", marginTop: -6, fontSize: 14 }}>These come from jobs where the student was marked Selected. Change them on the job page.</p>
          <table>
            <tbody>{jobOffers.map((o) => <tr key={o.id}><td>{o.label}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
