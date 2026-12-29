import Link from "next/link";
import { notFound } from "next/navigation";
import { requireHr } from "@/lib/hr-pin";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtWhen, HR_STATUSES, statusClass } from "@/lib/hr";
import { addFollowup, deleteContact, markReminderDone } from "@/actions/hr";
import { ConfirmForm } from "@/components/ConfirmForm";
import HrForm from "@/components/HrForm";

export default async function HrDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireHr();
  const { id } = await params;
  const { ok, error } = await searchParams;
  const db = createAdminClient();
  const [{ data: c }, { data: log }] = await Promise.all([
    db.from("hr_contacts").select("*").eq("id", id).maybeSingle(),
    db.from("hr_followups").select("id, note, status, created_at, created_by").eq("contact_id", id).order("created_at", { ascending: false }).limit(200),
  ]);
  if (!c) notFound();
  const byIds = [...new Set(log?.map((l) => l.created_by).filter(Boolean) as string[])];
  const { data: who } = byIds.length ? await db.from("profiles").select("id, full_name").in("id", byIds) : { data: [] as { id: string; full_name: string }[] };
  const nameOf = new Map(who?.map((w) => [w.id, w.full_name]));
  const due = c.reminder_at && !c.reminder_done && new Date(c.reminder_at) <= new Date();
  const statuses = HR_STATUSES.includes(c.status) ? HR_STATUSES : [...HR_STATUSES, c.status];
  return (
    <>
      <p><Link href="/admin/hr">← HR Connect</Link></p>
      <h1>{c.hr_name} · {c.company}</h1>
      {ok === "created" && <div className="msg ok">Contact added.</div>}
      {ok === "saved" && <div className="msg ok">Changes saved.</div>}
      {ok === "followup" && <div className="msg ok">Follow-up saved.</div>}
      {error && <div className="msg err">{error}</div>}
      <p style={{ marginTop: -6 }}>
        <span className={`pill ${statusClass(c.status)}`}>{c.status}</span>{" "}
        {c.appointment_at && <span style={{ color: "var(--muted)" }}>Appointment {fmtWhen(c.appointment_at)}</span>}
      </p>
      {c.reminder_at && !c.reminder_done && (
        <div className={`msg ${due ? "err" : "ok"}`} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <span>{due ? "Reminder due: " : "Reminder: "}{fmtWhen(c.reminder_at)}</span>
          <form action={markReminderDone}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value={`/admin/hr/${c.id}`} /><button type="submit" style={{ margin: 0 }}>Mark done</button></form>
        </div>
      )}

      <div className="card">
        <h2>Log a follow-up</h2>
        <form action={addFollowup}>
          <input type="hidden" name="id" value={c.id} />
          <label>What happened?</label>
          <textarea name="note" rows={3} required placeholder="Called, shared the student list, asked to call back next week…" style={{ width: "100%", padding: 9, border: "1px solid var(--line)", borderRadius: 6, font: "inherit" }} />
          <div className="grid">
            <div><label>Status now</label><select name="status" defaultValue={c.status}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label>Next reminder (optional)</label><input name="next_reminder" type="datetime-local" /></div>
          </div>
          <button type="submit" style={{ marginTop: 14 }}>Save follow-up</button>
        </form>
        <h2 style={{ marginTop: 26 }}>History</h2>
        {!log?.length ? <p style={{ color: "var(--muted)" }}>No follow-ups yet.</p> : (
          <table>
            <thead><tr><th style={{ width: 190 }}>When</th><th>Note</th><th>Status</th><th>By</th></tr></thead>
            <tbody>{log.map((l) => (
              <tr key={l.id}>
                <td>{fmtWhen(l.created_at)}</td><td style={{ whiteSpace: "pre-wrap" }}>{l.note}</td>
                <td>{l.status ? <span className={`pill ${statusClass(l.status)}`}>{l.status}</span> : "-"}</td>
                <td>{nameOf.get(l.created_by) ?? "-"}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>

      <h2>Contact details</h2>
      <HrForm contact={c} />

      <div className="card">
        <h2>Delete this contact</h2>
        <p style={{ color: "var(--muted)", fontSize: 14 }}>Removes the contact and its follow-up history. This cannot be undone.</p>
        <ConfirmForm action={deleteContact} message={`Delete ${c.hr_name} · ${c.company} and ${log?.length ?? 0} follow-up(s)? This cannot be undone.`}>
          <input type="hidden" name="id" value={c.id} />
          <button type="submit" style={{ background: "var(--err)" }}>Delete contact</button>
        </ConfirmForm>
      </div>
    </>
  );
}
