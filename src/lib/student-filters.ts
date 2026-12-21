// Filters for the admin Eligibility page. The page and the Excel download share this so they always agree.
export type RawParams = Record<string, string | string[] | undefined>;

export type Filters = {
  q: string; dept: string[]; batch: number[]; status: string[]; section: string;
  cgpaMin?: number; cgpaMax?: number; tenthMin?: number; twelfthMin?: number; diplomaMin?: number;
  saMin?: number; saMax?: number; haMin?: number; haMax?: number;
  cert: string; offers: "" | "has" | "none"; resume: "" | "yes" | "no"; photo: "" | "yes" | "no";
};

const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string | string[] | undefined) => {
  const s = one(v).trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};
const pick = <T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T | "" => {
  const s = one(v);
  return (allowed as readonly string[]).includes(s) ? (s as T) : "";
};

export function parseFilters(p: RawParams): Filters {
  return {
    q: one(p.q).trim().replace(/[%,()]/g, ""),
    dept: many(p.dept),
    batch: many(p.batch).map(Number).filter(Number.isInteger),
    status: many(p.status).filter((s) => ["active", "placed", "opted_out"].includes(s)),
    section: one(p.section).trim(),
    cgpaMin: num(p.cgpaMin), cgpaMax: num(p.cgpaMax), tenthMin: num(p.tenthMin), twelfthMin: num(p.twelfthMin), diplomaMin: num(p.diplomaMin),
    saMin: num(p.saMin), saMax: num(p.saMax), haMin: num(p.haMin), haMax: num(p.haMax),
    cert: one(p.cert).trim().replace(/[%,()]/g, ""),
    offers: pick(p.offers, ["has", "none"] as const),
    resume: pick(p.resume, ["yes", "no"] as const),
    photo: pick(p.photo, ["yes", "no"] as const),
  };
}

/** Student ids that hold at least one offer (an application marked "selected"). */
export async function studentsWithOffers(db: { from: (t: string) => any }): Promise<string[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const ids = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("applications").select("student_id").eq("status", "selected").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) ids.add(r.student_id);
    if ((data?.length ?? 0) < 1000) return [...ids];
  }
}

/** Adds every active filter to a students query. `offerIds` is needed only when the offers filter is set. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyFilters<Q>(query: Q, f: Filters, offerIds: string[] = []): Q {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q: any = query;
  if (f.q) q = q.or(`reg_no.ilike.%${f.q}%,name.ilike.%${f.q}%,email.ilike.%${f.q}%,phone.ilike.%${f.q}%`);
  if (f.dept.length) q = q.in("department_id", f.dept);
  if (f.batch.length) q = q.in("batch_year", f.batch);
  if (f.status.length) q = q.in("status", f.status);
  if (f.section) q = q.ilike("section", f.section);
  if (f.cgpaMin != null) q = q.gte("cgpa", f.cgpaMin);
  if (f.cgpaMax != null) q = q.lte("cgpa", f.cgpaMax);
  if (f.tenthMin != null) q = q.gte("tenth_pct", f.tenthMin);
  if (f.twelfthMin != null) q = q.gte("twelfth_pct", f.twelfthMin);
  if (f.diplomaMin != null) q = q.gte("diploma_pct", f.diplomaMin);
  if (f.saMin != null) q = q.gte("standing_arrears", f.saMin);
  if (f.saMax != null) q = q.lte("standing_arrears", f.saMax);
  if (f.haMin != null) q = q.gte("history_arrears", f.haMin);
  if (f.haMax != null) q = q.lte("history_arrears", f.haMax);
  if (f.cert) q = q.ilike("certifications", `%${f.cert}%`);
  if (f.resume === "yes") q = q.not("resume_path", "is", null);
  if (f.resume === "no") q = q.is("resume_path", null);
  if (f.photo === "yes") q = q.not("photo_path", "is", null);
  if (f.photo === "no") q = q.is("photo_path", null);
  if (f.offers === "has") q = q.in("id", offerIds.length ? offerIds : ["00000000-0000-0000-0000-000000000000"]);
  if (f.offers === "none" && offerIds.length) q = q.not("id", "in", `(${offerIds.join(",")})`);
  return q;
}

export const SELECT = "id, reg_no, name, department_id, section, email, phone, batch_year, tenth_pct, twelfth_pct, diploma_pct, cgpa, standing_arrears, history_arrears, certifications, status, photo_path, resume_path";
