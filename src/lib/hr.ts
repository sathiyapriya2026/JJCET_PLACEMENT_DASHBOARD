// Pure helpers for HR Connect, shared by the browser (upload) and the server (real validation).

export const HR_STATUSES = ["New", "Contacted", "Follow-up needed", "Interested", "Appointment fixed", "Visit done", "Not interested", "Closed"];

export type HrCells = Record<string, string>;
export type HrRaw = { n: number; cells: HrCells }; // n = row number in the sheet

export const HR_TEMPLATE_HEADERS = ["Name of the Company", "Name of the HR", "Contact No", "Mail ID", "Follow-up Status", "Appointment Date and Time", "Remainder", "Designation", "Notes"];
export const HR_TEMPLATE_SAMPLE = ["Example Technologies", "Priya Sharma", "9876543210", "priya@example.com", "Follow-up needed", "15/01/2027 10:30", "10/01/2027 09:00", "HR Manager", "Met at campus fair"];

const norm = (h: unknown) => String(h ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const HEADER_TO_FIELD: Record<string, string> = {
  sno: "_skip", slno: "_skip", serialno: "_skip",
  nameofthecompany: "company", companyname: "company", company: "company", organisation: "company", organization: "company",
  nameofthehr: "hr_name", hrname: "hr_name", hr: "hr_name", contactperson: "hr_name", name: "hr_name", personname: "hr_name",
  contactno: "phone", contactnumber: "phone", phoneno: "phone", phonenumber: "phone", phone: "phone", mobile: "phone", mobileno: "phone",
  mailid: "email", emailid: "email", email: "email", mail: "email",
  followupstatus: "status", status: "status", followup: "status",
  appointmentdateandtime: "appointment", appointmentdatetime: "appointment", appointmentdate: "appointment", appointment: "appointment",
  remainder: "reminder", reminder: "reminder", remainderdate: "reminder", reminderdate: "reminder", reminderdateandtime: "reminder", remainderdateandtime: "reminder",
  designation: "designation", role: "designation",
  notes: "notes", note: "notes", remarks: "notes", comments: "notes",
};

/** Excel dates arrive as Date objects holding the wall-clock time in UTC fields; turn every cell into text. */
function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return "";
    const p = (n: number) => String(n).padStart(2, "0");
    return `${v.getUTCFullYear()}-${p(v.getUTCMonth() + 1)}-${p(v.getUTCDate())}T${p(v.getUTCHours())}:${p(v.getUTCMinutes())}`;
  }
  return String(v).trim();
}

/** Turns sheet rows (first row = headers) into rows keyed by field name. */
export function parseHrSheet(sheet: unknown[][]): { rows: HrRaw[]; missing: string[] } {
  const headerIdx = sheet.findIndex((r) => r.some((c) => HEADER_TO_FIELD[norm(c)] === "company"));
  if (headerIdx < 0) return { rows: [], missing: ["Name of the Company"] };
  const fields = (sheet[headerIdx] ?? []).map((c) => HEADER_TO_FIELD[norm(c)] ?? "_skip");
  const missing = (["company", "hr_name"] as const).filter((f) => !fields.includes(f)).map((f) => (f === "company" ? "Name of the Company" : "Name of the HR"));
  const rows: HrRaw[] = [];
  sheet.slice(headerIdx + 1).forEach((r, i) => {
    const cells: HrCells = {};
    fields.forEach((f, c) => { if (f !== "_skip" && !(f in cells)) cells[f] = cellText(r[c]); });
    if (Object.values(cells).some((v) => v !== "")) rows.push({ n: headerIdx + 2 + i, cells });
  });
  return { rows, missing };
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** Reads a date and optional time as Indian time. Accepts dd/mm/yyyy [hh:mm [am/pm]] and yyyy-mm-dd[Thh:mm]. */
export function parseWhen(input: string, label: string): Parsed<string | null> {
  const s = input.trim();
  if (!s) return { ok: true, value: null };
  let y: number, mo: number, d: number, h = 9, mi = 0;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]+(\d{1,2}):(\d{2}))?/);
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; if (m[4]) { h = +m[4]; mi = +m[5]; } }
  else {
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:[ ,T]+(\d{1,2})[:.](\d{2})\s*([ap]m)?)?$/i);
    if (!m) return { ok: false, error: `${label} is not a date (use dd/mm/yyyy hh:mm)` };
    d = +m[1]; mo = +m[2]; y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    if (m[4]) {
      h = +m[4]; mi = +m[5];
      const ap = m[6]?.toLowerCase();
      if (ap === "pm" && h < 12) h += 12;
      if (ap === "am" && h === 12) h = 0;
    }
  }
  const p = (n: number) => String(n).padStart(2, "0");
  const check = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59)
    return { ok: false, error: `${label} is not a real date` };
  return { ok: true, value: `${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}:00+05:30` };
}

export type HrValue = {
  company: string; hr_name: string; phone: string | null; email: string | null; status: string;
  appointment_at: string | null; reminder_at: string | null; designation: string | null; notes: string | null;
};

/** Checks one row (from the form or the upload). Returns the clean value or the problems found. */
export function checkHr(c: Record<string, string | undefined>): { value?: HrValue; errors: string[] } {
  const t = (k: string) => (c[k] ?? "").trim();
  const errors: string[] = [];
  const company = t("company"), hr_name = t("hr_name");
  if (!company) errors.push("Company name is required");
  if (!hr_name) errors.push("HR name is required");
  const email = t("email").toLowerCase();
  if (email && !email.split(/[,;\s]+/).filter(Boolean).every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) errors.push("Mail ID is not valid");
  const phone = t("phone");
  if (phone.length > 60) errors.push("Contact No is too long");
  const appt = parseWhen(t("appointment"), "Appointment date"), rem = parseWhen(t("reminder"), "Reminder");
  if (!appt.ok) errors.push(appt.error);
  if (!rem.ok) errors.push(rem.error);
  const status = t("status").replace(/\s+/g, " ").slice(0, 60) || "New";
  if (errors.length || !appt.ok || !rem.ok) return { errors };
  return {
    errors,
    value: { company, hr_name, phone: phone || null, email: email || null, status, appointment_at: appt.value, reminder_at: rem.value, designation: t("designation") || null, notes: t("notes") || null },
  };
}

export const dupKey = (v: { company: string; hr_name: string; email: string | null }) =>
  v.email ? `e:${v.email.toLowerCase()}|${v.company.toLowerCase()}` : `n:${v.company.toLowerCase()}|${v.hr_name.toLowerCase()}`;

const IST = "Asia/Kolkata";
export const fmtWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) : "-";
/** For <input type="datetime-local">: the Indian wall-clock time. */
export const toInput = (iso: string | null) => {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
};

export const statusClass = (s: string) => {
  const k = s.toLowerCase();
  if (/not interested|closed/.test(k)) return "opted_out";
  if (/appointment|visit/.test(k)) return "placed";
  if (/interested|follow/.test(k)) return "pending";
  return "active";
};
