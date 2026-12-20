import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StudentProfile from "@/components/StudentProfile";
import FileUploadForm from "@/components/FileUploadForm";
import { createEditRequest, uploadPhoto, uploadResume } from "@/actions/student-self";
import { EDITABLE_FIELDS } from "@/lib/students";

const msgs: Record<string, string> = {
  nofile: "Choose a file first.",
  photosize: "Photo must be 20–50 KB.", phototype: "Photo must be a JPG or PNG image.",
  resumesize: "Resume must be 300–500 KB.", resumetype: "Resume must be a PDF.",
  upload: "Upload failed. Try again.", pending: "You already have a pending request for that field.",
  badfield: "Choose a field to change.", nostudent: "No student record is linked to your login. Contact your department staff.",
};
const oks: Record<string, string> = { photo: "Photo uploaded.", resume: "Resume uploaded.", request: "Edit request sent to your department staff." };

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("student");
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").maybeSingle();
  if (!student) return <div className="msg err">{msgs.nostudent}</div>;
  const { data: requests } = await supabase.from("edit_requests").select("*").eq("student_id", student.id).order("created_at", { ascending: false });

  return (
    <>
      <h1>My profile</h1>
      {ok && <div className="msg ok">{oks[ok]}</div>}
      {error && <div className="msg err">{msgs[error] ?? error}</div>}
      <StudentProfile student={student} />

      <div className="card">
        <h2>Photo and resume</h2>
        <FileUploadForm action={uploadPhoto} name="photo" label="Photo (JPG or PNG)" accept="image/jpeg,image/png" minKb={20} maxKb={50}
          hint="20–50 KB. Use a free image compressor if your photo is larger." />
        <FileUploadForm action={uploadResume} name="resume" label="Resume (PDF)" accept="application/pdf" minKb={300} maxKb={500}
          hint="300–500 KB, PDF only. It is renamed to Name_RegNo_Department.pdf automatically. Use a free PDF compressor if it is too large." />
      </div>

      <div className="card">
        <h2>Request a change to your details</h2>
        <p style={{ color: "var(--muted)", fontSize: 13 }}>Your profile changes only after your department staff approve the request.</p>
        <form action={createEditRequest}>
          <div className="grid">
            <div>
              <label htmlFor="field">Field</label>
              <select id="field" name="field" required>
                {Object.entries(EDITABLE_FIELDS).map(([k, d]) => <option key={k} value={k}>{d.label}</option>)}
              </select>
            </div>
            <div><label htmlFor="value">New value</label><input id="value" name="value" required /></div>
            <div><label htmlFor="note">Note (optional)</label><input id="note" name="note" maxLength={500} /></div>
          </div>
          <button type="submit">Send request</button>
        </form>
        {!!requests?.length && (
          <table style={{ marginTop: 16 }}>
            <thead><tr><th>Field</th><th>Old</th><th>New</th><th>Status</th><th>Reason</th></tr></thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}><td>{EDITABLE_FIELDS[r.field]?.label ?? r.field}</td><td>{r.old_value ?? "-"}</td><td>{r.new_value}</td><td>{r.status}</td><td>{r.reject_reason ?? ""}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
