"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { readSheet } from "read-excel-file/browser";
import writeExcelFile from "write-excel-file/browser";
import { HR_TEMPLATE_HEADERS, HR_TEMPLATE_SAMPLE, parseHrSheet, type HrRaw } from "@/lib/hr";
import { finishHrImport, importHrChunk, previewHrRows, type HrRowResult } from "@/actions/hr";

const CHUNK = 200;

export default function UploadHr() {
  const router = useRouter();
  const [rows, setRows] = useState<HrRaw[]>([]);
  const [results, setResults] = useState<HrRowResult[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ created: number; skipped: number; failed: number } | null>(null);

  async function downloadTemplate() {
    const head = HR_TEMPLATE_HEADERS.map((h) => ({ value: h, fontWeight: "bold" as const }));
    await writeExcelFile([head, HR_TEMPLATE_SAMPLE.map((v) => ({ value: v }))]).toFile("HR CONTACTS FORMAT.xlsx");
  }

  async function onFile(file: File | undefined) {
    setError(""); setResults(null); setDone(null); setRows([]);
    if (!file) return;
    try {
      setBusy("Reading file…");
      const { rows: parsed, missing } = parseHrSheet((await readSheet(file)) as unknown[][]);
      if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}`);
      if (!parsed.length) throw new Error("No contact rows found in the file");
      setRows(parsed);
      const out: HrRowResult[] = [];
      for (let i = 0; i < parsed.length; i += CHUNK) {
        setBusy(`Checking rows ${i + 1}–${Math.min(i + CHUNK, parsed.length)} of ${parsed.length}…`);
        out.push(...(await previewHrRows(parsed.slice(i, i + CHUNK))));
      }
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the file");
    } finally { setBusy(""); }
  }

  async function confirm() {
    if (!results) return;
    const ok = new Set(results.filter((r) => !r.errors.length && !r.duplicate).map((r) => r.n));
    const todo = rows.filter((r) => ok.has(r.n));
    let created = 0, skipped = results.filter((r) => r.duplicate).length;
    const failed = results.filter((r) => r.errors.length).length;
    try {
      for (let i = 0; i < todo.length; i += CHUNK) {
        setBusy(`Importing ${Math.min(i + CHUNK, todo.length)} of ${todo.length}…`);
        const r = await importHrChunk(todo.slice(i, i + CHUNK));
        created += r.created; skipped += r.skipped;
      }
      await finishHrImport(created, skipped, failed);
      setDone({ created, skipped, failed });
      setResults(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import stopped. Upload the file again; saved contacts are skipped.");
    } finally { setBusy(""); }
  }

  const bad = results?.filter((r) => r.errors.length) ?? [];
  const dup = results?.filter((r) => r.duplicate) ?? [];
  const fresh = results ? results.length - bad.length - dup.length : 0;

  return (
    <details className="card">
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Bulk upload HR contacts</summary>
      <p style={{ color: "var(--muted)", fontSize: 13 }}>
        Columns: Name of the Company, Name of the HR, Contact No, Mail ID, Follow-up Status, Appointment Date and Time, Remainder (Designation and Notes are optional).
        Dates read as dd/mm/yyyy hh:mm. Rows are checked first and nothing is saved until you confirm. Contacts already in HR Connect are skipped.
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => onFile(e.target.files?.[0])} disabled={!!busy} style={{ width: "auto" }} />
        <button type="button" onClick={downloadTemplate} style={{ background: "var(--muted)", margin: 0 }}>Download the format</button>
      </div>
      {busy && <p>{busy}</p>}
      {error && <div className="msg err" style={{ marginTop: 12 }}>{error}</div>}
      {results && (
        <div style={{ marginTop: 14 }}>
          <div className="msg ok"><strong>{fresh}</strong> new contacts will be added. {dup.length > 0 && <><strong>{dup.length}</strong> already exist and will be skipped. </>}{bad.length > 0 && <><strong>{bad.length}</strong> have problems and will not be added.</>}</div>
          {bad.length > 0 && (
            <table>
              <thead><tr><th>Row</th><th>Company</th><th>HR</th><th>Problem</th></tr></thead>
              <tbody>{bad.slice(0, 50).map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.company}</td><td>{r.hr_name}</td><td>{r.errors.join("; ")}</td></tr>)}</tbody>
            </table>
          )}
          {bad.length > 50 && <p style={{ color: "var(--muted)" }}>…and {bad.length - 50} more.</p>}
          <button type="button" onClick={confirm} disabled={!!busy || fresh === 0}>Add {fresh} contacts</button>
        </div>
      )}
      {done && <div className="msg ok" style={{ marginTop: 12 }}>Added {done.created} contacts. Skipped {done.skipped} existing. {done.failed > 0 && `${done.failed} rows had problems.`}</div>}
    </details>
  );
}
