import type { SupabaseClient } from "@supabase/supabase-js";

export type OfferRow = { student_id: string; company: string; department_id: string; status: string; batch_year: number; package_lpa?: number | null };

/**
 * Every offer: applications marked "selected" on a job, plus offers entered by hand (student_offers).
 * Pass `ids` to look at some students only. Row-level security limits staff to their own department.
 * If migration 0007 has not been run yet, only job offers are returned.
 */
export async function allOffers(db: SupabaseClient, ids?: string[]): Promise<OfferRow[]> {
  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
  // Job offers and hand-entered offers are read side by side, each paged 1000 rows at a time.
  const read = async (source: "applications" | "student_offers"): Promise<OfferRow[]> => {
    const out: OfferRow[] = [];
    for (let from = 0; ; from += 1000) {
      const run = (cols: string) => {
        let q = source === "applications"
          ? db.from("applications").select("student_id, jobs(company), students(department_id, status, batch_year)").eq("status", "selected")
          : db.from("student_offers").select(cols);
        if (ids) q = q.in("student_id", ids);
        return q.order("student_id").range(from, from + 999);
      };
      let { data, error } = await run("student_id, company, package_lpa, students(department_id, status, batch_year)");
      // Migration 0008 (package) may not be run yet: read the offers without it.
      if (error && source === "student_offers") ({ data, error } = await run("student_id, company, students(department_id, status, batch_year)"));
      if (error) {
        if (source === "student_offers") return out; // table not created yet
        throw new Error(error.message);
      }
      for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
        const st = one(r.students as { department_id: string; status: string; batch_year: number } | null);
        if (!st) continue;
        const company = source === "applications" ? one(r.jobs as { company: string } | null)?.company : (r.company as string);
        out.push({ student_id: r.student_id as string, company: company ?? "Unknown", department_id: st.department_id, status: st.status, batch_year: st.batch_year, package_lpa: r.package_lpa == null ? null : Number(r.package_lpa) });
      }
      if ((data?.length ?? 0) < 1000) return out;
    }
  };
  const out = (await Promise.all([read("applications"), read("student_offers")])).flat();
  return out;
}

/** "TCS (4.5 LPA)", or just the company when no package is recorded. */
export const offerLabel = (o: Pick<OfferRow, "company" | "package_lpa">) => (o.package_lpa != null ? `${o.company} (${o.package_lpa} LPA)` : o.company);

/** student id -> offers as "Company (package LPA)". */
export function groupByStudent(rows: OfferRow[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of rows) m.set(r.student_id, [...(m.get(r.student_id) ?? []), offerLabel(r)]);
  return m;
}
