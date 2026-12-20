"use client";
import { useState } from "react";

// Early feedback only; the server checks size and file type again.
export default function FileUploadForm({
  action, name, label, accept, minKb, maxKb, hint,
}: {
  action: (fd: FormData) => Promise<void>; name: string; label: string; accept: string; minKb: number; maxKb: number; hint: string;
}) {
  const [err, setErr] = useState("");
  return (
    <form action={action} style={{ marginBottom: 16 }}>
      <label htmlFor={name}>{label}</label>
      <input
        id={name} name={name} type="file" accept={accept} required
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return setErr("");
          const kb = f.size / 1024;
          setErr(kb < minKb || kb > maxKb ? `File is ${kb.toFixed(0)} KB. It must be ${minKb}–${maxKb} KB.` : "");
        }}
      />
      <small style={{ color: "var(--muted)" }}>{hint}</small>
      {err && <div className="msg err" style={{ marginTop: 6 }}>{err}</div>}
      <div><button type="submit" disabled={!!err}>Upload</button></div>
    </form>
  );
}
