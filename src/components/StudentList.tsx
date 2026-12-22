import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { setStudentStatus } from "@/actions/students";
import { requireProfile } from "@/lib/auth";
import { allOffers, groupByStudent } from "@/lib/offers";

export type ListParams = { q?: string; dept?: string; batch?: string; status?: string; page?: string };
const PAGE = 50;

export default async function StudentList({ role, base, params }: { role: "admin" | "staff"; base: string; params: ListParams }) {
  const supabase = await createClient(); // row-level security limits staff to their department
  const page = Math.max(1, Number(params.page) || 1);
  let q = supabase
    .from("students")
    .select("id, reg_no, name, department_id, batch_year, cgpa, standing_arrears, history_arrears, status", { count: "exact" })
    .order("reg_no").range((page - 1) * PAGE, page * PAGE - 1);
  const term = params.q?.trim().replace(/[%,()]/g, "");
  if (term) q = q.or(`reg_no.ilike.%${term}%,name.ilike.%${term}%,email.ilike.%${term}%`);
  if (params.dept && role === "admin") q = q.eq("department_id", params.dept);
  if (params.batch) q = q.eq("batch_year", Number(params.batch));
  if (params.status) q = q.eq("status", params.status);

  // The access check runs alongside the queries; the page redirects before showing anything if it fails.
  const [, { data: students, count }, { data: depts }, { data: batches }, offerRows] = await Promise.all([
    requireProfile(role),
    q,
    supabase.from("departments").select("id, code").order("code"),
    supabase.from("students").select("batch_year").order("batch_year", { ascending: false }).limit(2000),
    allOffers(supabase), // fetched alongside the page, so no second round trip
  ]);
  const codeOf = new Map(depts?.map((d) => [d.id, d.code]));

  // Offers = job applications marked "selected" plus offers entered by hand. Row-level security keeps staff to their department.
  const shown = new Set(students?.map((s) => s.id));
  const offers = groupByStudent(offerRows.filter((o) => shown.has(o.student_id)));
  const years = [...new Set(batches?.map((b) => b.batch_year))];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const link = (p: number) => {
    const sp = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `${base}/students?${sp}`;
  };

  return (
    <div className="card">
      <h2>Students ({count ?? 0})</h2>
      <form method="get" className="grid" style={{ marginBottom: 12 }}>
        <input name="q" defaultValue={params.q} placeholder="Search reg no, name, email" />
        {role === "admin" && (
          <select name="dept" defaultValue={params.dept ?? ""}>
            <option value="">All departments</option>
            {depts?.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
          </select>
        )}
        <select name="batch" defaultValue={params.batch ?? ""}>
          <option value="">All batches</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select name="status" defaultValue={params.status ?? ""}>
          <option value="">Any status</option>
          <option value="active">Active</option><option value="placed">Placed</option><option value="opted_out">Opted out</option>
        </select>
        <button type="submit" style={{ margin: 0 }}>Filter</button>
      </form>
      <table>
        <thead><tr><th>Reg no</th><th>Name</th><th>Dept</th><th>Batch</th><th>CGPA</th><th>Arrears (S/H)</th><th>Status</th><th>No of Offers</th><th>Companies placed</th>{role === "admin" && <th>Edit</th>}</tr></thead>
        <tbody>
          {students?.map((s) => (
            <tr key={s.id}>
              <td><Link href={`${base}/students/${s.id}`}>{s.reg_no}</Link></td>
              <td>{s.name}</td><td>{codeOf.get(s.department_id)}</td><td>{s.batch_year}</td>
              <td>{s.cgpa ?? "-"}</td><td>{s.standing_arrears}/{s.history_arrears}</td>
              <td>
                <form key={s.status} action={setStudentStatus} style={{ display: "flex", gap: 4 }}>
                  <input type="hidden" name="id" value={s.id} />
                  <select name="status" defaultValue={s.status} style={{ width: "auto" }}>
                    <option value="active">Active</option><option value="placed">Placed</option><option value="opted_out">Opted out</option>
                  </select>
                  <button type="submit" style={{ margin: 0, padding: "4px 10px" }}>Save</button>
                </form>
              </td>
              <td>{offers.get(s.id)?.length ?? 0}</td>
              <td>{offers.get(s.id)?.join(", ") ?? "-"}</td>
              {role === "admin" && <td><Link href={`/admin/students/${s.id}/offers`}>Edit</Link></td>}
            </tr>
          ))}
          {!students?.length && <tr><td colSpan={10}>No students found.</td></tr>}
        </tbody>
      </table>
      {pages > 1 && (
        <p>
          {page > 1 && <Link href={link(page - 1)}>← Previous</Link>} Page {page} of {pages} {page < pages && <Link href={link(page + 1)}>Next →</Link>}
        </p>
      )}
    </div>
  );
}
