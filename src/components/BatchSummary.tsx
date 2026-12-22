import type { OfferRow } from "@/lib/offers";

type Student = { batch_year: number; status: string; department_id: string };
export type JobLite = { company: string; batch_years: number[] | null; send_to_all: boolean };
/** Placement summary for one batch (or all), in the style of the college's results panel. */
export default function BatchSummary({ students, offers, jobs, batches, batch }: {
  students: Student[]; offers: OfferRow[]; jobs: JobLite[]; batches: number[]; batch: number | null;
}) {
  const inBatch = (y: number) => batch == null || y === batch;
  const strength = students.filter((s) => inBatch(s.batch_year) && s.status !== "opted_out").length; // opted-out students are not counted
  const mine = offers.filter((o) => inBatch(o.batch_year) && o.status !== "opted_out");
  const placedIds = new Set(mine.map((o) => o.student_id));
  const best = new Map<string, number>(); // highest package per student
  for (const o of mine) if (o.package_lpa != null) best.set(o.student_id, Math.max(best.get(o.student_id) ?? 0, o.package_lpa));
  const packages = mine.map((o) => o.package_lpa).filter((p): p is number => p != null);
  const avg = packages.length ? packages.reduce((a, b) => a + b, 0) / packages.length : null;
  const above5 = [...best.values()].filter((p) => p > 5).length;
  const pct = strength ? (placedIds.size / strength) * 100 : 0;
  const placedPct = pct < 10 ? pct.toFixed(1) : String(Math.round(pct)); // one decimal while the figure is small

  // Companies that came to campus: those with offers for this batch, plus those with a job open to this batch.
  const companies = new Set(mine.map((o) => o.company.trim().toLowerCase()));
  for (const j of jobs) if (batch == null || j.send_to_all || !j.batch_years?.length || j.batch_years.includes(batch)) companies.add(j.company.trim().toLowerCase());

  const kpis: [string, string, string?][] = [
    ["Placed students", `${placedPct}%`, `${placedIds.size} of ${strength}`],
    ["Above 5 LPA", String(above5), "students"],
    ["Average CTC", avg == null ? "-" : `${avg.toFixed(2)} LPA`],
    ["Companies visited for campus", String(companies.size)],
    ["No. of offers", String(mine.length)],
  ];

  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <h2 style={{ margin: 0 }}>Batch-wise placement summary{batch != null ? `: ${batch}` : ""}</h2>
        <form method="get" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select name="batch" defaultValue={batch ?? ""} aria-label="Batch" style={{ width: "auto" }}>
            <option value="">All batches</option>
            {batches.map((y) => <option key={y} value={y}>Batch {y}</option>)}
          </select>
          <button type="submit" style={{ margin: 0 }}>Show</button>
        </form>
      </div>
      <div className="kpis">
        {kpis.map(([label, value, sub]) => (
          <div className="kpi" key={label}>
            <span>{label}</span>
            <b>{value}</b>
            {sub && <small>{sub}</small>}
          </div>
        ))}
      </div>
      <p style={{ color: "var(--muted)", fontSize: 13, margin: "12px 0 0" }}>
        Placed means at least one offer. Opted-out students are not counted. Average CTC is the mean package over offers that have one, and Above 5 LPA counts students whose best package is over 5.
      </p>
    </div>
  );
}
