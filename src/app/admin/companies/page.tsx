import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { allOffers } from "@/lib/offers";

type Company = { key: string; name: string; offers: number; students: Set<string>; byDept: Map<string, number>; packages: number[] };

export default async function Companies({ searchParams }: { searchParams: Promise<{ q?: string; company?: string }> }) {
  const { q, company: open } = await searchParams;
  const supabase = await createClient();
  // Main admin and sub admins. The access check runs alongside the queries.
  const [, offers, { data: depts }, { data: jobRows }] = await Promise.all([
    requireProfile("admin"), allOffers(supabase), supabase.from("departments").select("id, code").order("code"),
    supabase.from("jobs").select("company"),
  ]);

  // One company however it is typed: "TCS", "tcs " and "Tcs" are the same row.
  const companies = new Map<string, Company>();
  for (const o of offers) {
    if (o.status === "opted_out") continue;
    const key = o.company.trim().toLowerCase();
    const c = companies.get(key) ?? { key, name: o.company.trim(), offers: 0, students: new Set<string>(), byDept: new Map<string, number>(), packages: [] };
    c.offers++;
    if (o.package_lpa != null) c.packages.push(o.package_lpa);
    c.students.add(o.student_id);
    c.byDept.set(o.department_id, (c.byDept.get(o.department_id) ?? 0) + 1);
    companies.set(key, c);
  }
  // Posting a job adds its company here straight away, even before anyone has an offer from it.
  for (const j of jobRows ?? []) {
    const key = j.company.trim().toLowerCase();
    if (key && !companies.has(key)) companies.set(key, { key, name: j.company.trim(), offers: 0, students: new Set<string>(), byDept: new Map<string, number>(), packages: [] });
  }
  const term = q?.trim().toLowerCase();
  const list = [...companies.values()].filter((c) => !term || c.key.includes(term)).sort((a, b) => b.offers - a.offers || a.name.localeCompare(b.name));
  const totalOffers = list.reduce((t, c) => t + c.offers, 0);
  const placedStudents = new Set(list.flatMap((c) => [...c.students])).size;
  const top = list.filter((c) => c.offers > 0).slice(0, 15);
  const maxOffers = Math.max(1, ...top.map((c) => c.offers));
  const deptCols = depts ?? [];

  // Students of the company that was clicked.
  const picked = open ? companies.get(open.trim().toLowerCase()) : undefined;
  const { data: pickedStudents } = picked
    ? await supabase.from("students").select("id, reg_no, name, department_id, batch_year").in("id", [...picked.students]).order("reg_no")
    : { data: null };
  const codeOf = new Map(deptCols.map((d) => [d.id, d.code]));
  const hereOf = (sid: string) => offers.filter((o) => o.student_id === sid && o.company.trim().toLowerCase() === picked?.key);
  const packagesOf = (sid: string) => hereOf(sid).map((o) => (o.package_lpa != null ? String(o.package_lpa) : "-")).join(", ");
  const highest = (c: Company) => (c.packages.length ? Math.max(...c.packages) : null);

  return (
    <>
      <h1>Company-wise placements</h1>
      <div className="stats">
        <div className="stat"><b>{list.length}</b><span>Companies (from jobs and offers)</span></div>
        <div className="stat warn"><b>{totalOffers}</b><span>Total offers</span></div>
        <div className="stat good"><b>{placedStudents}</b><span>Students with an offer</span></div>
        <div className="stat navy"><b>{list[0]?.offers ?? 0}</b><span>{list[0]?.offers ? `Most offers: ${list[0].name}` : "Most offers"}</span></div>
      </div>

      <form method="get" className="card" style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 260px" }}>
          <label htmlFor="q">Find a company</label>
          <input id="q" name="q" defaultValue={q} placeholder="Company name" />
        </div>
        <button type="submit" style={{ margin: 0 }}>Search</button>
        {term && <Link href="/admin/companies">Clear</Link>}
      </form>

      {picked && (
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0 }}>{picked.name}: {picked.students.size} {picked.students.size === 1 ? "student" : "students"}, {picked.offers} {picked.offers === 1 ? "offer" : "offers"}</h2>
            <Link href={`/admin/companies${q ? `?q=${encodeURIComponent(q)}` : ""}`}>Close</Link>
          </div>
          <table style={{ marginTop: 12 }}>
            <thead><tr><th>Reg no</th><th>Name</th><th>Dept</th><th>Batch</th><th>Offers here</th><th>Package (LPA)</th></tr></thead>
            <tbody>
              {pickedStudents?.map((s) => (
                <tr key={s.id}>
                  <td><Link href={`/admin/students/${s.id}`}>{s.reg_no}</Link></td><td>{s.name}</td><td>{codeOf.get(s.department_id)}</td><td>{s.batch_year}</td><td>{hereOf(s.id).length}</td><td>{packagesOf(s.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h2>Offers by company{list.length > top.length ? ` (top ${top.length})` : ""}</h2>
        {top.length === 0 ? <p style={{ color: "var(--muted)" }}>No offers recorded yet. Offers appear here once students are marked Selected on a job, or you add them from Students → Edit.</p> : (
          <div role="img" aria-label="Bar chart of offers per company. The table below has the same numbers.">
            {top.map((c) => (
              <div className="chart-row" key={c.key} style={{ gridTemplateColumns: "minmax(90px, 200px) minmax(0,1fr) 40px" }}>
                <Link href={`/admin/companies?${new URLSearchParams({ ...(q ? { q } : {}), company: c.name })}`} className="chart-label" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: "none" }}>{c.name}</Link>
                <div className="chart-track"><div className="chart-bar" style={{ width: `${(c.offers / maxOffers) * 100}%` }}><span style={{ flexGrow: 1, background: "linear-gradient(90deg, var(--brand), #4f6bff)" }} /></div></div>
                <span className="chart-total">{c.offers}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>All companies</h2>
        <table style={{ minWidth: 700 }}>
          <thead><tr><th>S.No</th><th>Company</th><th>Students placed</th><th>Offers</th><th>Highest package (LPA)</th>{deptCols.map((d) => <th key={d.id}>{d.code}</th>)}</tr></thead>
          <tbody>
            {list.map((c, i) => (
              <tr key={c.key}>
                <td>{i + 1}</td>
                <td><Link href={`/admin/companies?${new URLSearchParams({ ...(q ? { q } : {}), company: c.name })}`}>{c.name}</Link></td>
                <td>{c.students.size}</td><td>{c.offers}</td><td>{highest(c) ?? "-"}</td>
                {deptCols.map((d) => <td key={d.id}>{c.byDept.get(d.id) || ""}</td>)}
              </tr>
            ))}
            {!list.length && <tr><td colSpan={5 + deptCols.length}>No companies found.</td></tr>}
          </tbody>
          {list.length > 0 && (
            <tfoot>
              <tr><th colSpan={2}>TOTAL</th><th>{placedStudents}</th><th>{totalOffers}</th><th />{deptCols.map((d) => <th key={d.id}>{list.reduce((t, c) => t + (c.byDept.get(d.id) ?? 0), 0)}</th>)}</tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
