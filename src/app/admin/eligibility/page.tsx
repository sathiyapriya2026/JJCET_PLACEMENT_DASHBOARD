import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { applyFilters, parseFilters, studentsWithOffers, SELECT, type RawParams } from "@/lib/student-filters";

const PAGE = 50;

export default async function Eligibility({ searchParams }: { searchParams: Promise<RawParams> }) {
  await requireProfile("admin");
  const raw = await searchParams;
  const f = parseFilters(raw);
  const page = Math.max(1, Number(Array.isArray(raw.page) ? raw.page[0] : raw.page) || 1);
  const supabase = await createClient();

  const offerIds = f.offers ? await studentsWithOffers(supabase) : [];
  const [{ data: students, count }, { data: depts }, { data: meta }] = await Promise.all([
    applyFilters(supabase.from("students").select(SELECT, { count: "exact" }), f, offerIds).order("reg_no").range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("departments").select("id, code").order("code"),
    supabase.from("students").select("batch_year, section").limit(5000),
  ]);
  const years = [...new Set(meta?.map((m) => m.batch_year))].sort((a, b) => b - a);
  const sections = [...new Set(meta?.map((m) => m.section).filter(Boolean) as string[])].sort();
  const codeOf = new Map(depts?.map((d) => [d.id, d.code]));

  const offers = new Map<string, string[]>();
  const ids = students?.map((s) => s.id) ?? [];
  if (ids.length) {
    const { data: sel } = await supabase.from("applications").select("student_id, jobs(company)").eq("status", "selected").in("student_id", ids);
    for (const a of sel ?? []) {
      const job = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
      offers.set(a.student_id, [...(offers.get(a.student_id) ?? []), job?.company ?? "Unknown"]);
    }
  }

  const active = Object.entries(raw).filter(([k, v]) => k !== "page" && (Array.isArray(v) ? v.some(Boolean) : v));
  const qs = (extra: Record<string, string> = {}) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(raw)) if (k !== "page") for (const x of Array.isArray(v) ? v : [v]) if (x) sp.append(k, x);
    for (const [k, v] of Object.entries(extra)) sp.set(k, v);
    return sp.toString();
  };
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const v = (n?: number) => (n == null ? "" : String(n));
  const range = (label: string, min: string, max: string | null, dMin?: number, dMax?: number, step = "0.01") => (
    <div>
      <label>{label}</label>
      <div style={{ display: "flex", gap: 8 }}>
        <input name={min} type="number" step={step} min="0" placeholder="Min" defaultValue={v(dMin)} aria-label={`${label} minimum`} />
        {max && <input name={max} type="number" step={step} min="0" placeholder="Max" defaultValue={v(dMax)} aria-label={`${label} maximum`} />}
      </div>
    </div>
  );

  return (
    <>
      <h1>Eligibility selection</h1>
      <form method="get" className="card">
        <h2>Filters</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Combine any filters to pick the students who qualify. Leave a field empty to ignore it.</p>
        <div className="grid">
          <div><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={f.q} placeholder="Reg no, name, email, phone" /></div>
          <div>
            <label htmlFor="section">Section</label>
            <select id="section" name="section" defaultValue={f.section}>
              <option value="">Any section</option>
              {sections.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div><label htmlFor="cert">Certifications contain</label><input id="cert" name="cert" defaultValue={f.cert} placeholder="e.g. AWS" /></div>
        </div>

        <fieldset className="chips"><legend>Department</legend>
          {depts?.map((d) => <label className="chk" key={d.id}><input type="checkbox" name="dept" value={d.id} defaultChecked={f.dept.includes(d.id)} /> {d.code}</label>)}
        </fieldset>
        <fieldset className="chips"><legend>Batch</legend>
          {years.map((y) => <label className="chk" key={y}><input type="checkbox" name="batch" value={y} defaultChecked={f.batch.includes(y)} /> {y}</label>)}
        </fieldset>
        <fieldset className="chips"><legend>Status</legend>
          {[["active", "Active"], ["placed", "Placed"], ["opted_out", "Opted out"]].map(([k, l]) => (
            <label className="chk" key={k}><input type="checkbox" name="status" value={k} defaultChecked={f.status.includes(k)} /> {l}</label>
          ))}
        </fieldset>

        <div className="grid">
          {range("CGPA", "cgpaMin", "cgpaMax", f.cgpaMin, f.cgpaMax)}
          {range("10th %", "tenthMin", null, f.tenthMin)}
          {range("12th %", "twelfthMin", null, f.twelfthMin)}
          {range("Diploma %", "diplomaMin", null, f.diplomaMin)}
          {range("Standing arrears", "saMin", "saMax", f.saMin, f.saMax, "1")}
          {range("History of arrears", "haMin", "haMax", f.haMin, f.haMax, "1")}
          <div>
            <label htmlFor="offers">Offers</label>
            <select id="offers" name="offers" defaultValue={f.offers}>
              <option value="">Any</option><option value="has">Has at least one offer</option><option value="none">No offers</option>
            </select>
          </div>
          <div>
            <label htmlFor="resume">Resume</label>
            <select id="resume" name="resume" defaultValue={f.resume}>
              <option value="">Any</option><option value="yes">Uploaded</option><option value="no">Not uploaded</option>
            </select>
          </div>
          <div>
            <label htmlFor="photo">Photo</label>
            <select id="photo" name="photo" defaultValue={f.photo}>
              <option value="">Any</option><option value="yes">Uploaded</option><option value="no">Not uploaded</option>
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="submit">Show eligible students</button>
          {active.length > 0 && <Link href="/admin/eligibility">Clear all filters</Link>}
        </div>
      </form>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>{count ?? 0} eligible {count === 1 ? "student" : "students"}</h2>
          {!!count && <a href={`/api/eligibility?${qs()}`}>Download Excel</a>}
        </div>
        <table style={{ marginTop: 14, minWidth: 1100 }}>
          <thead><tr>
            <th>Reg no</th><th>Name</th><th>Dept</th><th>Batch</th><th>Section</th><th>Email</th><th>Phone</th><th>10th %</th><th>12th %</th><th>Diploma %</th>
            <th>CGPA</th><th>Arrears (S/H)</th><th>Certifications</th><th>Status</th><th>Offers</th><th>Resume</th>
          </tr></thead>
          <tbody>
            {students?.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/admin/students/${s.id}`}>{s.reg_no}</Link></td>
                <td>{s.name}</td><td>{codeOf.get(s.department_id)}</td><td>{s.batch_year}</td><td>{s.section ?? "-"}</td>
                <td>{s.email}</td><td>{s.phone}</td>
                <td>{s.tenth_pct ?? "-"}</td><td>{s.twelfth_pct ?? "-"}</td><td>{s.diploma_pct ?? "-"}</td><td>{s.cgpa ?? "-"}</td>
                <td>{s.standing_arrears}/{s.history_arrears}</td><td>{s.certifications ?? "-"}</td>
                <td><span className={`pill ${s.status}`}>{s.status.replace("_", " ")}</span></td>
                <td>{offers.get(s.id)?.join(", ") ?? "-"}</td>
                <td>{s.resume_path ? "Yes" : "No"}</td>
              </tr>
            ))}
            {!students?.length && <tr><td colSpan={16}>No students match these filters.</td></tr>}
          </tbody>
        </table>
        {pages > 1 && (
          <p>
            {page > 1 && <Link href={`/admin/eligibility?${qs({ page: String(page - 1) })}`}>← Previous</Link>} Page {page} of {pages}{" "}
            {page < pages && <Link href={`/admin/eligibility?${qs({ page: String(page + 1) })}`}>Next →</Link>}
          </p>
        )}
      </div>
    </>
  );
}
