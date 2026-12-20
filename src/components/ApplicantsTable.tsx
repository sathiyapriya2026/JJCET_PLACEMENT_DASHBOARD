import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";
import { updateApplicationStatus } from "@/actions/apply";

type St = { reg_no: string; name: string; department_id: string; email: string; phone: string; cgpa: number | null; resume_path: string | null };

/** RLS limits staff to their own department's applicants; admin sees all. */
export default async function ApplicantsTable({ jobId }: { jobId: string }) {
  const supabase = await createClient();
  const [{ data: apps }, { data: depts }] = await Promise.all([
    supabase.from("applications").select("id, status, applied_at, students(reg_no, name, department_id, email, phone, cgpa, resume_path)").eq("job_id", jobId).order("applied_at"),
    supabase.from("departments").select("id, code"),
  ]);
  const code = new Map(depts?.map((d) => [d.id, d.code]));
  const rows = (apps ?? []).map((a) => ({ a, s: a.students as unknown as St })).filter((r) => r.s);
  const links = await signedUrls("resumes", rows.map((r) => r.s.resume_path));
  return (
    <div className="card">
      <h2>Applicants ({rows.length}) <a href={`/api/jobs/${jobId}/applicants`} style={{ fontSize: 14, marginLeft: 12 }}>Download Excel</a></h2>
      <table>
        <thead><tr><th>Reg no</th><th>Name</th><th>Dept</th><th>CGPA</th><th>Contact</th><th>Resume</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map(({ a, s }) => (
            <tr key={a.id}>
              <td>{s.reg_no}</td><td>{s.name}</td><td>{code.get(s.department_id)}</td><td>{s.cgpa ?? "-"}</td>
              <td>{s.email}<br />{s.phone}</td>
              <td>{links.get(s.resume_path ?? "") ? <a href={links.get(s.resume_path!)} target="_blank">PDF</a> : "-"}</td>
              <td>
                <form key={a.status} action={updateApplicationStatus} style={{ display: "flex", gap: 4 }}>
                  <input type="hidden" name="id" value={a.id} />
                  <select name="status" defaultValue={a.status} style={{ width: "auto" }}>
                    <option value="applied">Applied</option><option value="shortlisted">Shortlisted</option>
                    <option value="selected">Selected</option><option value="rejected">Rejected</option>
                  </select>
                  <button type="submit" style={{ margin: 0, padding: "4px 10px" }}>Save</button>
                </form>
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7}>No applicants yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
