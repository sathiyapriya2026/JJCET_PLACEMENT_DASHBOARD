import type { SupabaseClient } from "@supabase/supabase-js";

export type OfferRow = { student_id: string; company: string; department_id: string; status: string };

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
      let q = source === "applications"
        ? db.from("applications").select("student_id, jobs(company), students(department_id, status)").eq("status", "selected")
        : db.from("student_offers").select("student_id, company, students(department_id, status)");
      if (ids) q = q.in("student_id", ids);
      const { data, error } = await q.order("student_id").range(from, from + 999);
      if (error) {
        if (source === "student_offers") return out; // table not created yet
        throw new Error(error.message);
      }
      for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
        const st = one(r.students as { department_id: string; status: string } | null);
        if (!st) continue;
        const company = source === "applications" ? one(r.jobs as { company: string } | null)?.company : (r.company as string);
        out.push({ student_id: r.student_id as string, company: company ?? "Unknown", department_id: st.department_id, status: st.status });
      }
      if ((data?.length ?? 0) < 1000) return out;
    }
  };
  const out = (await Promise.all([read("applications"), read("student_offers")])).flat();
  return out;
}

/** student id -> company names. */
export function groupByStudent(rows: OfferRow[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of rows) m.set(r.student_id, [...(m.get(r.student_id) ?? []), r.company]);
  return m;
}
