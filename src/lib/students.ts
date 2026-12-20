// Pure helpers shared by the browser (upload preview) and the server (the real validation).

export type Cell = string | number | boolean | null | undefined | Date;
export type RawRow = { n: number; cells: Record<string, Cell> }; // n = row number in the sheet
export type Dept = { id: string; code: string; name: string; branch_code?: string | null };

export const norm = (h: unknown) => String(h ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Header names are matched leniently: case, spaces, dots and % are ignored.
const HEADER_TO_FIELD: Record<string, string> = {
  sno: "_skip", slno: "_skip", serialno: "_skip",
  regno: "reg_no", registerno: "reg_no", registrationno: "reg_no", registernumber: "reg_no",
  name: "name", studentname: "name",
  department: "department", dept: "department", branch: "department",
  section: "section",
  emailid: "email", email: "email",
  phonenumber: "phone", phone: "phone", mobile: "phone", mobileno: "phone",
  "10th": "tenth_pct", "10thpercentage": "tenth_pct", "12th": "twelfth_pct", "12thpercentage": "twelfth_pct",
  diploma: "diploma_pct", cgpa: "cgpa",
  noofstandingarrears: "standing_arrears", standingarrears: "standing_arrears",
  noofhistoryofarrears: "history_arrears", historyofarrears: "history_arrears",
  certificationname: "certifications", certifications: "certifications", certification: "certifications",
  batch: "batch_year", passingoutyear: "batch_year", batchyear: "batch_year", year: "batch_year",
};

export const TEMPLATE_HEADERS = [
  "S.NO.", "REG.NO.", "NAME", "DEPARTMENT", "SECTION", "EMAIL ID", "PHONE NUMBER", "10TH %", "12TH%",
  "DIPLOMA", "CGPA", "NO. OF STANDING ARREARS", "NO. OF HISTORY OF ARREARS", "CERTIFICATION NAME", "BATCH",
];

/** Turns sheet rows (first row = headers) into RawRows keyed by field name. */
export function parseSheet(sheet: unknown[][]): { rows: RawRow[]; missing: string[] } {
  const headerIdx = sheet.findIndex((r) => r.some((c) => HEADER_TO_FIELD[norm(c)] === "reg_no"));
  if (headerIdx < 0) return { rows: [], missing: ["REG.NO."] };
  const fields = (sheet[headerIdx] ?? []).map((c) => HEADER_TO_FIELD[norm(c)] ?? "_skip");
  const missing = ["reg_no", "name", "department", "email", "phone"]
    .filter((f) => !fields.includes(f))
    .map((f) => ({ reg_no: "REG.NO.", name: "NAME", department: "DEPARTMENT", email: "EMAIL ID", phone: "PHONE NUMBER" })[f]!);
  const rows: RawRow[] = [];
  sheet.slice(headerIdx + 1).forEach((r, i) => {
    const cells: Record<string, Cell> = {};
    fields.forEach((f, c) => { if (f !== "_skip") cells[f] = r[c] as Cell; });
    const blank = Object.values(cells).every((v) => v === null || v === undefined || String(v).trim() === "");
    if (!blank) rows.push({ n: headerIdx + 2 + i, cells });
  });
  return { rows, missing };
}

const blank = (v: Cell) => v === null || v === undefined || String(v).trim() === "";
const str = (v: Cell) => String(v ?? "").trim();

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function pct(v: Cell, label: string, max: number): Parsed<number | null> {
  if (blank(v)) return { ok: true, value: null };
  const n = Number(String(v).replace("%", "").trim());
  if (!Number.isFinite(n) || n < 0 || n > max) return { ok: false, error: `${label} must be a number from 0 to ${max}` };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

function count(v: Cell, label: string): Parsed<number> {
  if (blank(v)) return { ok: true, value: 0 };
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) return { ok: false, error: `${label} must be a whole number, 0 or more` };
  return { ok: true, value: n };
}

export function parsePhone(v: Cell): Parsed<string> {
  let d = str(v).replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^\d{10}$/.test(d) ? { ok: true, value: d } : { ok: false, error: "Phone number must be 10 digits" };
}

export function parseEmail(v: Cell): Parsed<string> {
  const e = str(v).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? { ok: true, value: e } : { ok: false, error: "Email is not valid" };
}

/** Fields a student may ask to change. Used for both bulk upload and edit requests. */
export const EDITABLE_FIELDS: Record<string, { label: string; parse: (v: Cell) => Parsed<string | number | null> }> = {
  name: { label: "Name", parse: (v) => (blank(v) ? { ok: false, error: "Name is required" } : { ok: true, value: str(v) }) },
  section: { label: "Section", parse: (v) => ({ ok: true, value: blank(v) ? null : str(v) }) },
  email: { label: "Email", parse: parseEmail },
  phone: { label: "Phone number", parse: parsePhone },
  tenth_pct: { label: "10th %", parse: (v) => pct(v, "10th %", 100) },
  twelfth_pct: { label: "12th %", parse: (v) => pct(v, "12th %", 100) },
  diploma_pct: { label: "Diploma %", parse: (v) => pct(v, "Diploma %", 100) },
  cgpa: { label: "CGPA", parse: (v) => pct(v, "CGPA", 10) },
  standing_arrears: { label: "Standing arrears", parse: (v) => count(v, "Standing arrears") },
  history_arrears: { label: "History of arrears", parse: (v) => count(v, "History of arrears") },
  certifications: { label: "Certifications", parse: (v) => ({ ok: true, value: blank(v) ? null : str(v) }) },
};

export type StudentRecord = {
  reg_no: string; name: string; department_id: string; section: string | null; email: string; phone: string;
  batch_year: number; tenth_pct: number | null; twelfth_pct: number | null; diploma_pct: number | null; cgpa: number | null;
  standing_arrears: number; history_arrears: number; certifications: string | null;
};

export function validateStudentRow(
  raw: RawRow, depts: Dept[], defaultBatch: number,
): { errors: string[]; value?: StudentRecord } {
  const c = raw.cells;
  const errors: string[] = [];

  const reg_no = str(c.reg_no).toUpperCase();
  if (!reg_no) errors.push("REG.NO. is required");
  else if (!/^[A-Z0-9_-]+$/.test(reg_no)) errors.push("REG.NO. may only contain letters, digits, - and _");
  else if (reg_no.length < 6) errors.push("REG.NO. must be at least 6 characters (it is the starting password)");

  // Matches the short name (CSE, "ai & ds"), the full name or the branch code (104); case and spaces are ignored.
  const squash = (v: string) => v.toLowerCase().replace(/\s+/g, "");
  const deptKey = squash(str(c.department));
  const dept = depts.find((d) => squash(d.code) === deptKey || squash(d.name) === deptKey || (!!d.branch_code && d.branch_code === deptKey));
  if (!deptKey) errors.push("DEPARTMENT is required");
  else if (!dept) errors.push(`DEPARTMENT "${str(c.department)}" does not match any department code`);

  const rec: Record<string, string | number | null> = {};
  for (const [field, def] of Object.entries(EDITABLE_FIELDS)) {
    const r = def.parse(c[field]);
    if (r.ok) rec[field] = r.value;
    else errors.push(r.error);
  }

  let batch = defaultBatch;
  if (!blank(c.batch_year)) {
    const b = Number(c.batch_year);
    if (!Number.isInteger(b) || b < 2000 || b > 2100) errors.push("BATCH must be a year such as 2026");
    else batch = b;
  }

  if (errors.length || !dept) return { errors };
  return {
    errors,
    value: { reg_no, department_id: dept.id, batch_year: batch, ...rec } as StudentRecord,
  };
}
