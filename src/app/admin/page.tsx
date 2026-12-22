import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import OfferSummary from "@/components/OfferSummary";

export default async function AdminHome() {
  await requireProfile("admin");
  const supabase = await createClient();
  const n = async (table: "departments" | "jobs" | "students") =>
    (await supabase.from(table).select("*", { count: "exact", head: true })).count ?? 0;
  const cnt = async (status: string) => (await supabase.from("students").select("*", { count: "exact", head: true }).eq("status", status)).count ?? 0;
  const appCnt = async (status: string) => (await supabase.from("applications").select("*", { count: "exact", head: true }).eq("status", status)).count ?? 0;
  const [depts, jobs, students, active, placed, optedOut, applied, shortlisted, selected, pending, { data: depList }] = await Promise.all([
    n("departments"), n("jobs"), n("students"), cnt("active"), cnt("placed"), cnt("opted_out"),
    appCnt("applied"), appCnt("shortlisted"), appCnt("selected"),
    supabase.from("edit_requests").select("*", { count: "exact", head: true }).eq("status", "pending").then((r) => r.count ?? 0),
    supabase.from("departments").select("id, code").order("code"),
  ]);
  const perDept = await Promise.all((depList ?? []).map(async (d) => {
    const c = async (s?: string) => {
      // Strength leaves out students who opted out of placement.
      let q = supabase.from("students").select("*", { count: "exact", head: true }).eq("department_id", d.id).neq("status", "opted_out");
      if (s) q = q.eq("status", s);
      return (await q).count ?? 0;
    };
    const [total, pl] = await Promise.all([c(), c("placed")]);
    return { id: d.id, code: d.code, total, placed: pl };
  }));
  const tiles: [string, number, string][] = [
    ["Students", students, ""], ["Active", active, ""], ["Placed", placed, "good"], ["Opted out", optedOut, "navy"], ["Departments", depts, "navy"],
    ["Jobs posted", jobs, ""], ["Applied", applied, ""], ["Shortlisted", shortlisted, "warn"], ["Selected", selected, "good"], ["Pending edit requests", pending, pending ? "red" : "navy"],
  ];
  return (
    <>
      <h1>Placement overview</h1>
      <div className="stats">{tiles.map(([k, v, tone]) => <div className={`stat ${tone}`} key={k}><b>{v}</b><span>{k}</span></div>)}</div>
      <div className="card">
        <h2>Placed by department</h2>
        <table>
          <thead><tr><th>Dept</th><th>Students</th><th>Placed</th><th>%</th></tr></thead>
          <tbody>
            {perDept.map((d) => <tr key={d.code}><td>{d.code}</td><td>{d.total}</td><td>{d.placed}</td><td><div className="bar" style={{ "--pct": `${d.total ? Math.round((d.placed / d.total) * 100) : 0}%` } as React.CSSProperties}><i /><em>{d.total ? Math.round((d.placed / d.total) * 100) : 0}%</em></div></td></tr>)}
            {!perDept.length && <tr><td colSpan={4}>No departments yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <OfferSummary depts={perDept.map(({ id, code, total }) => ({ id, code, total }))} />
    </>
  );
}
