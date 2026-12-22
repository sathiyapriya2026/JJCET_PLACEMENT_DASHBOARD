import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { allOffers } from "@/lib/offers";
import OfferSummary from "@/components/OfferSummary";

type Slim = { department_id: string; status: string };

export default async function AdminHome() {
  const supabase = await createClient();
  const head = (table: "jobs" | "edit_requests" | "applications", status?: string) => {
    const q = supabase.from(table).select("*", { count: "exact", head: true });
    return (status ? q.eq("status", status) : table === "edit_requests" ? q.eq("status", "pending") : q).then((r) => r.count ?? 0);
  };
  // Everything is requested at once: about one round trip to the database instead of several in a row.
  const firstPage = supabase.from("students").select("department_id, status", { count: "exact" }).order("id").range(0, 999);
  // The access check runs alongside the queries; the page redirects before anything is shown if it fails.
  const [, first, depList, jobs, applied, shortlisted, selected, pending, offers] = await Promise.all([
    requireProfile("admin"), firstPage, supabase.from("departments").select("id, code").order("code").then((r) => r.data ?? []),
    head("jobs"), head("applications", "applied"), head("applications", "shortlisted"), head("applications", "selected"), head("edit_requests"),
    allOffers(supabase),
  ]);
  const students: Slim[] = [...(first.data ?? [])];
  const total = first.count ?? students.length;
  if (total > 1000) {
    const rest = await Promise.all(
      Array.from({ length: Math.ceil(total / 1000) - 1 }, (_, i) =>
        supabase.from("students").select("department_id, status").order("id").range((i + 1) * 1000, (i + 1) * 1000 + 999).then((r) => r.data ?? [])),
    );
    students.push(...rest.flat());
  }

  const by = (s: string) => students.filter((x) => x.status === s).length;
  const active = by("active"), placed = by("placed"), optedOut = by("opted_out");
  // Strength leaves out students who opted out of placement.
  const perDept = depList.map((d) => {
    const mine = students.filter((s) => s.department_id === d.id && s.status !== "opted_out");
    return { id: d.id, code: d.code, total: mine.length, placed: mine.filter((s) => s.status === "placed").length };
  });
  const tiles: [string, number, string][] = [
    ["Students", students.length, ""], ["Active", active, ""], ["Placed", placed, "good"], ["Opted out", optedOut, "navy"], ["Departments", depList.length, "navy"],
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
      <OfferSummary depts={perDept.map(({ id, code, total }) => ({ id, code, total }))} offers={offers} />
    </>
  );
}
