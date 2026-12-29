import Link from "next/link";
import { requireHr } from "@/lib/hr-pin";
import { createAdminClient } from "@/lib/supabase/admin";
import { fmtWhen, HR_STATUSES, statusClass } from "@/lib/hr";
import { lockHr, markReminderDone } from "@/actions/hr";
import UploadHr from "@/components/UploadHr";

const PAGE = 50;
type Sp = { q?: string; status?: string; view?: string; page?: string; ok?: string };

export default async function HrConnect({ searchParams }: { searchParams: Promise<Sp> }) {
  await requireHr();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().replace(/[%,()]/g, " ");
  const view = sp.view === "due" || sp.view === "appts" ? sp.view : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const db = createAdminClient();
  const now = new Date().toISOString();
  const week = new Date(Date.now() + 7 * 86_400_000).toISOString();

  let list = db.from("hr_contacts").select("*", { count: "exact" });
  if (q) list = list.or(`company.ilike.%${q}%,hr_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  if (sp.status) list = list.eq("status", sp.status);
  if (view === "due") list = list.eq("reminder_done", false).lte("reminder_at", now).order("reminder_at");
  else if (view === "appts") list = list.gte("appointment_at", now).order("appointment_at");
  else list = list.order("updated_at", { ascending: false });

  const count = (build: (b: ReturnType<typeof base>) => unknown) => build(base()) as PromiseLike<{ count: number | null }>;
  function base() { return db.from("hr_contacts").select("*", { count: "exact", head: true }); }

  const [{ data: rows, count: total, error: listError }, all, due, appts, fresh, { data: sts }] = await Promise.all([
    list.range((page - 1) * PAGE, page * PAGE - 1),
    count((b) => b),
    count((b) => b.eq("reminder_done", false).lte("reminder_at", now)),
    count((b) => b.gte("appointment_at", now).lte("appointment_at", week)),
    count((b) => b.eq("status", "New")),
    db.from("hr_contacts").select("status").limit(5000),
  ]);
  const statuses = [...new Set([...HR_STATUSES, ...(sts?.map((s) => s.status) ?? [])])];
  const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE));
  const qs = (o: Partial<Sp>) => {
    const p = new URLSearchParams();
    Object.entries({ q: sp.q, status: sp.status, view: sp.view, ...o }).forEach(([k, v]) => { if (v) p.set(k, String(v)); });
    const s = p.toString();
    return `/admin/hr${s ? `?${s}` : ""}`;
  };
  const tiles: [string, number | null, string, string][] = [
    ["Total contacts", all.count, "navy", qs({ view: "", status: "", q: "" })],
    ["Reminders due", due.count, "red", qs({ view: "due", status: "", q: "" })],
    ["Appointments this week", appts.count, "good", qs({ view: "appts", status: "", q: "" })],
    ["Not contacted yet", fresh.count, "warn", qs({ view: "", status: "New", q: "" })],
  ];

  return (
    <>
      <h1>HR Connect</h1>
      {listError && <div className="msg err">HR Connect is not set up in the database yet. Run <code>0009_hr_connect.sql</code> from the project&apos;s supabase/migrations folder in the Supabase SQL Editor, then reload.</div>}
      {sp.ok === "deleted" && <div className="msg ok">Contact deleted.</div>}
      <div className="stats">{tiles.map(([k, v, tone, href]) => <div className={`stat ${tone}`} key={k}><b>{v ?? 0}</b><Link href={href}>{k}</Link></div>)}</div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <Link href="/admin/hr/new"><button type="button" style={{ margin: 0 }}>Add HR contact</button></Link>
        <a href="/api/hr/export"><button type="button" style={{ margin: 0, background: "var(--muted)" }}>Download full workbook</button></a>
        <form action={lockHr} style={{ marginLeft: "auto" }}><button type="submit" style={{ margin: 0, background: "var(--navy-2)" }}>Lock HR Connect</button></form>
      </div>

      <UploadHr />

      <div className="card">
        <form method="get" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end", marginBottom: 14 }}>
          {view && <input type="hidden" name="view" value={view} />}
          <div style={{ flex: "1 1 240px" }}><label>Search</label><input name="q" defaultValue={sp.q ?? ""} placeholder="Company, HR name, mail or number" /></div>
          <div style={{ flex: "0 1 220px" }}>
            <label>Status</label>
            <select name="status" defaultValue={sp.status ?? ""}><option value="">All statuses</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
          </div>
          <button type="submit" style={{ margin: 0 }}>Filter</button>
          {(sp.q || sp.status || view) && <Link href="/admin/hr">Clear</Link>}
        </form>
        {view === "due" && <p style={{ color: "var(--muted)" }}>Showing contacts whose reminder time has come. </p>}
        {view === "appts" && <p style={{ color: "var(--muted)" }}>Showing upcoming appointments, soonest first.</p>}
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Company</th><th>HR</th><th>Contact no</th><th>Mail ID</th><th>Status</th><th>Appointment</th><th>Reminder</th><th></th></tr></thead>
            <tbody>
              {rows?.map((c) => {
                const overdue = c.reminder_at && !c.reminder_done && c.reminder_at <= now;
                return (
                  <tr key={c.id}>
                    <td><Link href={`/admin/hr/${c.id}`}><strong>{c.company}</strong></Link></td>
                    <td>{c.hr_name}{c.designation && <small style={{ display: "block", color: "var(--muted)" }}>{c.designation}</small>}</td>
                    <td>{c.phone ?? "-"}</td>
                    <td>{c.email ?? "-"}</td>
                    <td><span className={`pill ${statusClass(c.status)}`}>{c.status}</span></td>
                    <td>{fmtWhen(c.appointment_at)}</td>
                    <td style={overdue ? { color: "var(--err)", fontWeight: 600 } : c.reminder_done ? { color: "var(--muted)" } : undefined}>
                      {fmtWhen(c.reminder_at)}{c.reminder_at && c.reminder_done && " ✓"}
                      {overdue && (
                        <form action={markReminderDone} style={{ display: "inline", marginLeft: 8 }}>
                          <input type="hidden" name="id" value={c.id} /><input type="hidden" name="back" value={qs({ page: sp.page })} />
                          <button type="submit" className="link" style={{ margin: 0 }}>Mark done</button>
                        </form>
                      )}
                    </td>
                    <td><Link href={`/admin/hr/${c.id}`}>Open</Link></td>
                  </tr>
                );
              })}
              {!rows?.length && <tr><td colSpan={8}>{total === 0 && !sp.q && !sp.status && !view ? "No HR contacts yet. Add one or upload your sheet." : "No contacts match."}</td></tr>}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <p style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 14 }}>
            {page > 1 && <Link href={qs({ page: String(page - 1) })}>← Previous</Link>}
            <span style={{ color: "var(--muted)" }}>Page {page} of {pages} · {total} contacts</span>
            {page < pages && <Link href={qs({ page: String(page + 1) })}>Next →</Link>}
          </p>
        )}
      </div>
    </>
  );
}
