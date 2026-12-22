"use client";
import { useState } from "react";
import { createJob, previewEligible, updateJob } from "@/actions/jobs";

type Dept = { id: string; code: string };
export type JobInitial = {
  id: string; title: string; company: string; description: string; apply_link: string; deadline: string;
  send_to_all: boolean; batch_years: number[]; department_ids: string[];
  min_cgpa: string; max_standing_arrears: string; max_history_arrears: string; include_inactive: boolean;
};
type Preview = { count: number; byDept: { code: string; count: number }[]; sample: string[] };

export default function JobForm({ depts, years, initial }: { depts: Dept[]; years: number[]; initial?: JobInitial }) {
  const editing = !!initial;
  const [f, setF] = useState(initial ?? {
    title: "", company: "", description: "", apply_link: "", deadline: "",
    send_to_all: false, batch_years: [] as number[], department_ids: [] as string[],
    min_cgpa: "", max_standing_arrears: "", max_history_arrears: "", include_inactive: false,
  });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((p) => ({ ...p, [k]: v })); setPreview(null); };
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const criteria = () => ({
    send_to_all: f.send_to_all, batch_years: f.batch_years, department_ids: f.department_ids,
    min_cgpa: f.min_cgpa === "" ? null : Number(f.min_cgpa),
    max_standing_arrears: f.max_standing_arrears === "" ? null : Number(f.max_standing_arrears),
    max_history_arrears: f.max_history_arrears === "" ? null : Number(f.max_history_arrears),
    include_inactive: f.include_inactive,
  });

  async function runPreview() {
    setBusy(true); setErr("");
    try { setPreview(await previewEligible(criteria())); } catch { setErr("Could not calculate the preview."); } finally { setBusy(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const input = { ...criteria(), title: f.title, company: f.company, description: f.description, apply_link: f.apply_link, deadline: f.deadline };
      const r = initial ? await updateJob(initial.id, input) : await createJob(input);
      if (r?.error) setErr(r.error); // on success the action redirects
    } catch (x) {
      if (x instanceof Error && x.message === "NEXT_REDIRECT") throw x;
      setErr("Could not save the job.");
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit}>
      <div className="card">
        <h2>Job details</h2>
        <div className="grid">
          <div><label>Company</label><input value={f.company} onChange={(e) => set("company", e.target.value)} required /></div>
          <div><label>Role / title</label><input value={f.title} onChange={(e) => set("title", e.target.value)} required /></div>
          <div><label>Apply link (optional)</label><input value={f.apply_link} onChange={(e) => set("apply_link", e.target.value)} placeholder="https://" /></div>
          <div><label>Last date to apply</label><input type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} /></div>
        </div>
        <label>Description</label>
        <textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={5} style={{ width: "100%", padding: 9, border: "1px solid var(--line)", borderRadius: 6, font: "inherit" }} />
      </div>

      <div className="card">
        <h2>Who is eligible</h2>
        <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
          <input type="checkbox" style={{ width: "auto" }} checked={f.send_to_all} onChange={(e) => set("send_to_all", e.target.checked)} /> All students (ignore the rules below)
        </label>
        <fieldset disabled={f.send_to_all} style={{ border: 0, padding: 0, margin: 0, opacity: f.send_to_all ? 0.5 : 1 }}>
          <label>Batches (leave empty for any)</label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {years.map((y) => (
              <label key={y} style={{ display: "flex", gap: 4, alignItems: "center", margin: 0, color: "var(--ink)" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={f.batch_years.includes(y)} onChange={() => set("batch_years", toggle(f.batch_years, y))} /> {y}
              </label>
            ))}
            {!years.length && <span style={{ color: "var(--muted)" }}>No students uploaded yet.</span>}
          </div>
          <label>Departments (leave empty for any)</label>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {depts.map((d) => (
              <label key={d.id} style={{ display: "flex", gap: 4, alignItems: "center", margin: 0, color: "var(--ink)" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={f.department_ids.includes(d.id)} onChange={() => set("department_ids", toggle(f.department_ids, d.id))} /> {d.code}
              </label>
            ))}
          </div>
          <div className="grid">
            <div><label>Minimum CGPA</label><input type="number" step="0.01" min={0} max={10} value={f.min_cgpa} onChange={(e) => set("min_cgpa", e.target.value)} /></div>
            <div><label>Max standing arrears</label><input type="number" min={0} value={f.max_standing_arrears} onChange={(e) => set("max_standing_arrears", e.target.value)} /></div>
            <div><label>Max history of arrears</label><input type="number" min={0} value={f.max_history_arrears} onChange={(e) => set("max_history_arrears", e.target.value)} /></div>
          </div>
        </fieldset>
        <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
          <input type="checkbox" style={{ width: "auto" }} checked={f.include_inactive} onChange={(e) => set("include_inactive", e.target.checked)} /> Also include Placed and Opted-out students
        </label>
        <button type="button" onClick={runPreview} disabled={busy} style={{ background: "var(--muted)" }}>Preview eligible students</button>
        {preview && (
          <div className="msg ok" style={{ marginTop: 12 }}>
            <strong>{preview.count}</strong> eligible students.{" "}
            {preview.byDept.map((d) => `${d.code}: ${d.count}`).join(" · ")}
            {preview.sample.length > 0 && <div style={{ marginTop: 6 }}>Sample: {preview.sample.join("; ")}</div>}
          </div>
        )}
      </div>

      {err && <div className="msg err">{err}</div>}
      <button type="submit" disabled={busy || (!editing && !preview)} title={editing || preview ? "" : "Preview the eligible students first"}>{editing ? "Save changes" : "Create job"}</button>
      {!editing && !preview && <small style={{ color: "var(--muted)", marginLeft: 8 }}>Run the preview first to check who will be eligible.</small>}
    </form>
  );
}
