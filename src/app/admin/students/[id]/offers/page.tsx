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
  package: "Enter the package in LPA as a number above 0, for example 4.5.",
  migration: "Run migrations 0007_student_offers.sql and 0008_offer_package.sql in the Supabase SQL Editor first, then try again.",
};

export default async function EditOffers({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("admin");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("id, reg_no, name").eq("id", id).maybeSingle();
  if (!student) notFound();
  const [withPkg, { data: fromJobs }] = await Promise.all([
    supabase.from("student_offers").select("id, company, package_lpa").eq("student_id", id).order("created_at"),
    supabase.from("applications").select("id, jobs(company, title)").eq("student_id", id).eq("status", "selected"),
  ]);
  // Before migration 0008 the package column does not exist: read without it and say so.
  const noPackageColumn = !!withPkg.error && /package_lpa/.test(withPkg.error.message);
  const manual: { id: string; company: string; package_lpa?: number | null }[] | null = noPackageColumn
    ? (await supabase.from("student_offers").select("id, company").eq("student_id", id).order("created_at")).data
    : withPkg.data;
  const jobOffers = (fromJobs ?? []).map((a) => {
    const j = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
    return { id: a.id, label: j ? `${j.company} (${j.title})` : "Unknown job" };
  });
  const total = (manual?.length ?? 0) + jobOffers.length;
  const msg = (ok && MESSAGES[ok]) || (error && MESSAGES[error]) || (noPackageColumn && MESSAGES.migration);

  return (
    <>
      <p><Link href={`/admin/students?q=${student.reg_no}`}>← Students</Link></p>
      <h1>Offers: {student.name}</h1>
      <p style={{ color: "var(--muted)", marginTop: -8 }}>{student.reg_no} · {total} {total === 1 ? "offer" : "offers"} in total</p>
      {msg && <div className={`msg ${error || noPackageColumn ? "err" : "ok"}`} role={error || noPackageColumn ? "alert" : "status"}>{msg}</div>}

      <div className="card">
        <h2>Add an offer</h2>
        <form action={addOffer} style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
          <input type="hidden" name="student_id" value={student.id} />
          <div style={{ flex: "1 1 260px" }}>
            <label htmlFor="company">Company</label>
            <input id="company" name="company" maxLength={120} required />
          </div>
          <div style={{ flex: "0 1 170px" }}>
            <label htmlFor="package_lpa">Package (LPA)</label>
            <input id="package_lpa" name="package_lpa" type="number" step="0.01" min="0.01" max="999" required placeholder="e.g. 4.5" />
          </div>
          <button type="submit" style={{ margin: 0 }}>Add offer</button>
        </form>
        <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 0 }}>One row is one offer, and the package is required. Add the same company again if the student holds more than one offer from it.</p>
      </div>

      <div className="card">
        <h2>Offers entered here</h2>
        <table>
          <thead><tr><th>Company and package (LPA)</th><th>Actions</th></tr></thead>
          <tbody>
            {manual?.map((o) => (
              <tr key={o.id}>
                <td>
                  <form action={updateOffer} id={`f-${o.id}`} style={{ display: "flex", gap: 8 }}>
                    <input type="hidden" name="student_id" value={student.id} />
                    <input type="hidden" name="id" value={o.id} />
                    <input name="company" defaultValue={o.company} maxLength={120} required aria-label="Company" />
                    <input name="package_lpa" type="number" step="0.01" min="0.01" max="999" required defaultValue={o.package_lpa ?? ""} placeholder="LPA" aria-label="Package in LPA" style={{ maxWidth: 120 }} />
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
