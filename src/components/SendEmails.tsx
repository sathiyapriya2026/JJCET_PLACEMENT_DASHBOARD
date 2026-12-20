"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { processEmailBatch } from "@/actions/jobs";

export default function SendEmails({ pending }: { pending: number }) {
  const router = useRouter();
  const [log, setLog] = useState("");
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    let sent = 0, failed = 0;
    try {
      for (let guard = 0; guard < 500; guard++) {
        const r = await processEmailBatch();
        sent += r.sent; failed += r.failed;
        setLog(`Sent ${sent}, failed ${failed}, ${r.remaining} still pending…`);
        if (r.error) { setLog(r.error); break; }
        if (!r.remaining || (!r.sent && !r.failed)) break;
      }
    } catch { setLog("Stopped by an error. Click again to continue; nothing is sent twice."); }
    setRunning(false);
    router.refresh();
  }

  return (
    <div>
      <button type="button" onClick={run} disabled={running || pending === 0}>{running ? "Sending…" : `Send queued emails (${pending})`}</button>
      {log && <div className="msg ok" style={{ marginTop: 10 }}>{log}</div>}
    </div>
  );
}
