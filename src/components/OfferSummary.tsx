import { createClient } from "@/lib/supabase/server";
import { allOffers } from "@/lib/offers";

type Dept = { id: string; code: string; total: number };
const STEPS = [
  { n: 5, label: "Five offers (5)", short: "5 offers", color: "#0d1642" },
  { n: 4, label: "Four offers (4)", short: "4 offers", color: "#2338a8" },
  { n: 3, label: "Triple offers (3)", short: "3 offers", color: "#4f6bff" },
  { n: 2, label: "Double offers (2)", short: "2 offers", color: "#f7a823" },
  { n: 1, label: "Single offers (1)", short: "1 offer", color: "#2f9e6f" },
] as const;

/** Departments with how many students hold 1, 2, 3, 4 or 5+ offers (job applications marked "selected" plus offers entered by hand), as a chart and a table. */
export default async function OfferSummary({ depts }: { depts: Dept[] }) {
  const supabase = await createClient();
  const perStudent = new Map<string, { dept: string; offers: number }>();
  for (const o of await allOffers(supabase)) {
    if (o.status === "opted_out") continue;
    const cur = perStudent.get(o.student_id) ?? { dept: o.department_id, offers: 0 };
    cur.offers++;
    perStudent.set(o.student_id, cur);
  }

  const rows = depts.map((d) => {
    const by: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let offers = 0, placed = 0;
    for (const s of perStudent.values()) if (s.dept === d.id) { by[Math.min(s.offers, 5)]++; offers += s.offers; placed++; }
    return { ...d, by, offers, placed };
  });
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((t, r) => t + f(r), 0);
  const max = Math.max(1, ...rows.map((r) => r.total));

  return (
    <div className="card">
      <h2>Offers by department</h2>
      <p style={{ color: "var(--muted)", marginTop: -6, fontSize: 14 }}>
        Strength leaves out students who opted out. A student counts once under the number of offers they hold, and “Placed so far” means at least one offer.
      </p>

      <div className="chart" role="img" aria-label="Stacked bars per department showing students with one to five offers and students without an offer. The table below has the same numbers.">
        <ul className="legend">
          {[...STEPS].reverse().map((s) => <li key={s.n}><i style={{ background: s.color }} />{s.short}</li>)}
          <li><i style={{ background: "#e3e7f1" }} />No offer yet</li>
        </ul>
        {rows.map((r) => (
          <div className="chart-row" key={r.id}>
            <span className="chart-label">{r.code}</span>
            <div className="chart-track">
              <div className="chart-bar" style={{ width: `${(r.total / max) * 100}%` }}>
                {[...STEPS].reverse().map((s) => r.by[s.n] > 0 && (
                  <span key={s.n} style={{ flexGrow: r.by[s.n], background: s.color }} title={`${r.code}: ${r.by[s.n]} with ${s.short}`}>{r.by[s.n]}</span>
                ))}
                {r.total - r.placed > 0 && <span className="none" style={{ flexGrow: r.total - r.placed }} title={`${r.code}: ${r.total - r.placed} without an offer`}>{r.total - r.placed}</span>}
              </div>
            </div>
            <span className="chart-total">{r.placed}/{r.total}</span>
          </div>
        ))}
      </div>

      <table style={{ marginTop: 22, minWidth: 820 }}>
        <thead>
          <tr><th>S.No</th><th>Dept</th><th>Strength</th><th>Placed so far</th>{STEPS.map((s) => <th key={s.n}>{s.label}</th>)}<th>Total offers</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td>{i + 1}</td><td>{r.code}</td><td>{r.total}</td><td>{r.placed}</td>
              {STEPS.map((s) => <td key={s.n}>{r.by[s.n] || ""}</td>)}
              <td>{r.offers}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={10}>No departments yet.</td></tr>}
        </tbody>
        {rows.length > 0 && (
          <tfoot>
            <tr>
              <th colSpan={2}>TOTAL</th><th>{sum((r) => r.total)}</th><th>{sum((r) => r.placed)}</th>
              {STEPS.map((s) => <th key={s.n}>{sum((r) => r.by[s.n])}</th>)}<th>{sum((r) => r.offers)}</th>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
