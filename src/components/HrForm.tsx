import { HR_STATUSES, toInput } from "@/lib/hr";
import { saveContact } from "@/actions/hr";

export type HrContact = {
  id: string; company: string; hr_name: string; designation: string | null; phone: string | null; email: string | null; status: string;
  appointment_at: string | null; reminder_at: string | null; notes: string | null;
};

export default function HrForm({ contact }: { contact?: HrContact }) {
  const statuses = contact && !HR_STATUSES.includes(contact.status) ? [...HR_STATUSES, contact.status] : HR_STATUSES;
  return (
    <form action={saveContact} className="card">
      {contact && <input type="hidden" name="id" value={contact.id} />}
      <div className="grid">
        <div><label>Name of the company</label><input name="company" defaultValue={contact?.company} required /></div>
        <div><label>Name of the HR</label><input name="hr_name" defaultValue={contact?.hr_name} required /></div>
        <div><label>Designation (optional)</label><input name="designation" defaultValue={contact?.designation ?? ""} /></div>
        <div><label>Contact no</label><input name="phone" defaultValue={contact?.phone ?? ""} inputMode="tel" /></div>
        <div><label>Mail ID</label><input name="email" type="text" defaultValue={contact?.email ?? ""} /></div>
        <div>
          <label>Follow-up status</label>
          <select name="status" defaultValue={contact?.status ?? "New"}>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
        </div>
        <div><label>Appointment date and time</label><input name="appointment" type="datetime-local" defaultValue={toInput(contact?.appointment_at ?? null)} /></div>
        <div><label>Reminder</label><input name="reminder" type="datetime-local" defaultValue={toInput(contact?.reminder_at ?? null)} /></div>
      </div>
      <label>Notes</label>
      <textarea name="notes" rows={4} defaultValue={contact?.notes ?? ""} style={{ width: "100%", padding: 9, border: "1px solid var(--line)", borderRadius: 6, font: "inherit" }} />
      <button type="submit" style={{ marginTop: 14 }}>{contact ? "Save changes" : "Add contact"}</button>
    </form>
  );
}
