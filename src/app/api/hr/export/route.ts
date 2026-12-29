import writeExcelFile from "write-excel-file/node";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hrIsOpen } from "@/lib/hr-pin";
import { fmtWhen, HR_STATUSES } from "@/lib/hr";

type Contact = {
  id: string; company: string; hr_name: string; designation: string | null; phone: string | null; email: string | null; status: string;
  appointment_at: string | null; reminder_at: string | null; reminder_done: boolean; last_contacted_at: string | null; notes: string | null; updated_at: string;
};
type Followup = { contact_id: string; note: string; status: string | null; created_at: string; created_by: string | null };

const bold = (value: string) => ({ value, fontWeight: "bold" as const });
const cell = (v: string | number | null | undefined) => ({ value: (v ?? "") as string | number });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" });

async function all<T>(table: string, order: string): Promise<T[] | null> {
  const db = createAdminClient();
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select("*").order(order).range(from, from + 999);
    if (error) return null;
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}

// Excel workbook of all HR Connect data: an abstract, every contact's current status, and the follow-up history.
// Admin only, and only while HR Connect is open (PIN entered).
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role, must_change_password").eq("id", user.id).single();
  if (!me || me.role !== "admin" || me.must_change_password) return new Response("Forbidden", { status: 403 });
  if (!(await hrIsOpen(user.id))) return new Response("Enter the HR Connect PIN first", { status: 403 });

  const [contacts, followups, { data: people }] = await Promise.all([
    all<Contact>("hr_contacts", "company"),
    all<Followup>("hr_followups", "created_at"),
    createAdminClient().from("profiles").select("id, full_name"),
  ]);
  if (!contacts || !followups) return new Response("Could not read HR Connect data", { status: 500 });
  const who = new Map(people?.map((p) => [p.id, p.full_name]));
  const byId = new Map(contacts.map((c) => [c.id, c]));
  contacts.sort((a, b) => a.company.localeCompare(b.company) || a.hr_name.localeCompare(b.hr_name));

  const now = Date.now(), week = now + 7 * 86_400_000;
  const dueReminders = contacts.filter((c) => c.reminder_at && !c.reminder_done && new Date(c.reminder_at).getTime() <= now).length;
  const pendingReminders = contacts.filter((c) => c.reminder_at && !c.reminder_done).length;
  const upcoming = contacts.filter((c) => c.appointment_at && new Date(c.appointment_at).getTime() >= now);
  const thisWeek = upcoming.filter((c) => new Date(c.appointment_at!).getTime() <= week).length;
  const followCount = new Map<string, number>();
  followups.forEach((f) => followCount.set(f.contact_id, (followCount.get(f.contact_id) ?? 0) + 1));

  // ---- Sheet 1: abstract ----
  const statusCount = new Map<string, number>();
  contacts.forEach((c) => statusCount.set(c.status, (statusCount.get(c.status) ?? 0) + 1));
  const statuses = [...HR_STATUSES, ...[...statusCount.keys()].filter((s) => !HR_STATUSES.includes(s)).sort()];
  const byCompany = new Map<string, Contact[]>();
  contacts.forEach((c) => { const k = c.company.trim().toLowerCase(); byCompany.set(k, [...(byCompany.get(k) ?? []), c]); });

  const abstract = [
    [bold("HR Connect – Abstract")],
    [cell(`Prepared on ${fmtWhen(new Date().toISOString())}`)],
    [],
    [bold("Summary"), bold("Count")],
    [cell("Total HR contacts"), cell(contacts.length)],
    [cell("Companies"), cell(byCompany.size)],
    [cell("Follow-ups logged"), cell(followups.length)],
    [cell("Reminders due now"), cell(dueReminders)],
    [cell("Reminders pending (all)"), cell(pendingReminders)],
    [cell("Upcoming appointments"), cell(upcoming.length)],
    [cell("Appointments in the next 7 days"), cell(thisWeek)],
    [],
    [bold("Follow-up status"), bold("Contacts")],
    ...statuses.map((s) => [cell(s), cell(statusCount.get(s) ?? 0)]),
    [],
    [bold("Company-wise summary")],
    [bold("Company"), bold("HR contacts"), bold("Latest status"), bold("Next appointment"), bold("Reminders pending"), bold("Follow-ups")],
    ...[...byCompany.values()].sort((a, b) => a[0].company.localeCompare(b[0].company)).map((list) => {
      const latest = [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
      const next = list.filter((c) => c.appointment_at && new Date(c.appointment_at).getTime() >= now).map((c) => c.appointment_at!).sort()[0];
      return [
        cell(list[0].company), cell(list.length), cell(latest.status), cell(next ? fmtWhen(next) : ""),
        cell(list.filter((c) => c.reminder_at && !c.reminder_done).length), cell(list.reduce((n, c) => n + (followCount.get(c.id) ?? 0), 0)),
      ];
    }),
  ];

  // ---- Sheet 2: current status of every contact ----
  const statusHead = ["Name of the Company", "Name of the HR", "Designation", "Contact No", "Mail ID", "Follow-up Status", "Appointment Date and Time", "Remainder", "Reminder state", "Last contacted", "Follow-ups", "Notes"].map(bold);
  const statusRows = contacts.map((c) => [
    cell(c.company), cell(c.hr_name), cell(c.designation), cell(c.phone), cell(c.email), cell(c.status),
    cell(c.appointment_at ? fmtWhen(c.appointment_at) : ""), cell(c.reminder_at ? fmtWhen(c.reminder_at) : ""),
    cell(!c.reminder_at ? "" : c.reminder_done ? "Done" : new Date(c.reminder_at).getTime() <= now ? "Due" : "Pending"),
    cell(c.last_contacted_at ? dateOnly(c.last_contacted_at) : ""), cell(followCount.get(c.id) ?? 0), cell(c.notes),
  ]);

  // ---- Sheet 3: follow-up history ----
  const hist = followups.filter((f) => byId.has(f.contact_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const histHead = ["Date and time", "Company", "HR", "Status", "What happened", "By"].map(bold);
  const histRows = hist.map((f) => {
    const c = byId.get(f.contact_id)!;
    return [cell(fmtWhen(f.created_at)), cell(c.company), cell(c.hr_name), cell(f.status), cell(f.note), cell(f.created_by ? who.get(f.created_by) : "")];
  });

  const buf = await writeExcelFile([
    { sheet: "Abstract", data: abstract },
    { sheet: "Current status", data: [statusHead, ...statusRows] },
    { sheet: "Follow-up history", data: [histHead, ...histRows] },
  ]).toBuffer();
  const stamp = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="HR Connect ${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
