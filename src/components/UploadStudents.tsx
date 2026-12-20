"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { readSheet } from "read-excel-file/browser";
import writeExcelFile from "write-excel-file/browser";
import { parseSheet, TEMPLATE_HEADERS, type RawRow } from "@/lib/students";
import { importStudentChunk, validateStudentChunk, type RowResult } from "@/actions/students";

const VALIDATE_CHUNK = 200;
const IMPORT_CHUNK = 25; // each row creates a login (~1 s), so keep a request well under the 10 s serverless limit

function downloadCsv(name: string, rows: string[][]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function UploadStudents({ defaultBatch, deptCode }: { defaultBatch: number; deptCode?: string }) {
  const router = useRouter();
  const [batch, setBatch] = useState(defaultBatch);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [results, setResults] = useState<RowResult[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ created: number; updated: number; failed: { n: number; reg_no: string; reason: string }[] } | null>(null);

  async function downloadTemplate() {
    const head = TEMPLATE_HEADERS.map((h) => ({ value: h, fontWeight: "bold" as const }));
    const sample = [1, "2026CS001", "Student Name", deptCode ?? "CSE", "A", "student@college.edu", "9876543210", 92.5, 88, "", 8.4, 0, 0, "AWS Cloud Practitioner", batch];
    await writeExcelFile([head, sample.map((v) => ({ value: v as string | number }))]).toFile("STUDENT DATA FORMAT.xlsx");
  }

  async function onFile(file: File | undefined) {
    setError(""); setResults(null); setDone(null); setRows([]);
    if (!file) return;
    try {
      setBusy("Reading file…");
      const { rows: parsed, missing } = parseSheet((await readSheet(file)) as unknown[][]);
      if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}`);
      if (!parsed.length) throw new Error("No student rows found in the file");
      setRows(parsed);
      const out: RowResult[] = [];
      for (let i = 0; i < parsed.length; i += VALIDATE_CHUNK) {
        setBusy(`Checking rows ${i + 1}–${Math.min(i + VALIDATE_CHUNK, parsed.length)} of ${parsed.length}…`);
        out.push(...(await validateStudentChunk(parsed.slice(i, i + VALIDATE_CHUNK), batch)));
      }
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the file");
    } finally { setBusy(""); }
  }

  async function confirm() {
    if (!results) return;
    const ok = new Set(results.filter((r) => !r.errors.length).map((r) => r.n));
    const todo = rows.filter((r) => ok.has(r.n));
    const total = { created: 0, updated: 0, failed: results.filter((r) => r.errors.length).map((r) => ({ n: r.n, reg_no: r.reg_no, reason: r.errors.join("; ") })) };
    try {
      for (let i = 0; i < todo.length; i += IMPORT_CHUNK) {
        setBusy(`Importing ${Math.min(i + IMPORT_CHUNK, todo.length)} of ${todo.length}…`);
        const r = await importStudentChunk(todo.slice(i, i + IMPORT_CHUNK), batch);
        total.created += r.created; total.updated += r.updated; total.failed.push(...r.failed);
      }
      setDone(total);
      setResults(null);
      router.refresh(); // show the new students in the list below
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import stopped. Re-upload the file; finished rows are simply updated.");
    } finally { setBusy(""); }
  }

  const bad = results?.filter((r) => r.errors.length) ?? [];
  const fresh = results?.filter((r) => !r.errors.length && r.isNew).length ?? 0;
  const upd = results?.filter((r) => !r.errors.length && r.isNew === false) ?? [];

  return (
    <div className="card">
      <h2>Bulk upload students</h2>
      <p style={{ color: "var(--muted)", fontSize: 13 }}>
        Rows are checked first and nothing is saved until you confirm. Re-uploading an existing REG.NO. updates that student.
        {deptCode ? ` You can upload only ${deptCode} students.` : ""}
      </p>
      <div className="grid">
        <div>
          <label htmlFor="batch">Batch (passing-out year) for rows without a BATCH column</label>
          <input id="batch" type="number" value={batch} min={2000} max={2100} onChange={(e) => setBatch(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="file">Excel file (.xlsx)</label>
          <input id="file" type="file" accept=".xlsx" disabled={!!busy} onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>
      <button type="button" onClick={downloadTemplate} style={{ background: "var(--muted)" }}>Download template</button>
      {busy && <div className="msg ok" style={{ marginTop: 12 }}>{busy}</div>}
      {error && <div className="msg err" style={{ marginTop: 12 }}>{error}</div>}

      {results && (
        <div style={{ marginTop: 16 }}>
          <h2>Preview</h2>
          <p>
            <strong>{fresh}</strong> new · <strong>{upd.length}</strong> updates · <strong style={{ color: bad.length ? "var(--err)" : undefined }}>{bad.length}</strong> with errors
          </p>
          {bad.length > 0 && (
            <>
              <table>
                <thead><tr><th>Row</th><th>REG.NO.</th><th>Problem</th></tr></thead>
                <tbody>{bad.slice(0, 15).map((r) => <tr key={r.n}><td>{r.n}</td><td>{r.reg_no}</td><td>{r.errors.join("; ")}</td></tr>)}</tbody>
              </table>
              {bad.length > 15 && <p>…and {bad.length - 15} more. Download the full error report.</p>}
              <button type="button" onClick={() => downloadCsv("upload-errors.csv", [["Row", "REG.NO.", "Problem"], ...bad.map((r) => [String(r.n), r.reg_no, r.errors.join("; ")])])} style={{ background: "var(--muted)" }}>Download error report</button>{" "}
            </>
          )}
          {upd.length > 0 && (
            <>
              <h2 style={{ marginTop: 16 }}>Existing students that will change</h2>
              <table>
                <thead><tr><th>REG.NO.</th><th>Fields that change</th></tr></thead>
                <tbody>{upd.slice(0, 15).map((r) => <tr key={r.n}><td>{r.reg_no}</td><td>{r.changes?.length ? r.changes.join(", ") : "No changes"}</td></tr>)}</tbody>
              </table>
              {upd.length > 15 && <p>…and {upd.length - 15} more.</p>}
            </>
          )}
          <button type="button" disabled={!!busy || fresh + upd.length === 0} onClick={confirm}>
            Confirm import of {fresh + upd.length} valid row{fresh + upd.length === 1 ? "" : "s"}
          </button>
        </div>
      )}

      {done && (
        <div style={{ marginTop: 16 }}>
          <div className="msg ok">Import finished: {done.created} created, {done.updated} updated, {done.failed.length} failed.</div>
          {done.failed.length > 0 && (
            <button type="button" onClick={() => downloadCsv("upload-errors.csv", [["Row", "REG.NO.", "Problem"], ...done.failed.map((r) => [String(r.n), r.reg_no, r.reason])])} style={{ background: "var(--muted)" }}>
              Download error report
            </button>
          )}
          <p style={{ color: "var(--muted)", fontSize: 13 }}>New students sign in with their REG.NO. as username and password, and must change it at first login.</p>
        </div>
      )}
    </div>
  );
}
