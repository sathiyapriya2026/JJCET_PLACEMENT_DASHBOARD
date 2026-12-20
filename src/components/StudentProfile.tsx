import { createClient } from "@/lib/supabase/server";
import { signedUrl } from "@/lib/storage";
import { EDITABLE_FIELDS } from "@/lib/students";

type S = {
  id: string; reg_no: string; name: string; department_id: string; section: string | null; email: string; phone: string;
  batch_year: number; tenth_pct: number | null; twelfth_pct: number | null; diploma_pct: number | null; cgpa: number | null;
  standing_arrears: number; history_arrears: number; certifications: string | null; status: string;
  photo_path: string | null; resume_path: string | null;
};

/** Read-only profile. The caller loads the student with the user's own client, so RLS already approved access. */
export default async function StudentProfile({ student }: { student: S }) {
  const supabase = await createClient();
  const [{ data: dept }, photo, resume] = await Promise.all([
    supabase.from("departments").select("code, name").eq("id", student.department_id).single(),
    signedUrl("photos", student.photo_path),
    signedUrl("resumes", student.resume_path),
  ]);
  const rows: [string, React.ReactNode][] = [
    ["Reg no", student.reg_no], ["Department", dept ? `${dept.code} – ${dept.name}` : "-"], ["Batch", student.batch_year],
    ["Status", <span key="s" className={`pill ${student.status}`}>{student.status.replace("_", " ")}</span>],
    ...Object.entries(EDITABLE_FIELDS).map(([f, d]) => [d.label, (student as unknown as Record<string, unknown>)[f] ?? "-"] as [string, React.ReactNode]),
    ["Resume", resume ? <a key="r" href={resume} target="_blank">View resume (PDF)</a> : "Not uploaded"],
  ];
  return (
    <div className="card" style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
      <div>
        {photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={photo} alt="Student photo" width={120} height={150} style={{ objectFit: "cover", borderRadius: 12 }} />
          : <div style={{ width: 120, height: 150, background: "var(--bg)", borderRadius: 12, display: "grid", placeItems: "center", color: "var(--muted)" }}>No photo</div>}
      </div>
      <table style={{ flex: 1, minWidth: 260 }}>
        <tbody>{rows.map(([k, v]) => <tr key={k}><th style={{ width: 170 }}>{k}</th><td>{v}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
