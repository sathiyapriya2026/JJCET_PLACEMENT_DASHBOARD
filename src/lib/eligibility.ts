import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

export type Criteria = {
  send_to_all: boolean;
  batch_years: number[] | null;
  department_ids: string[] | null;
  min_cgpa: number | null;
  max_standing_arrears: number | null;
  max_history_arrears: number | null;
  include_inactive: boolean;
};

export type Eligible = { id: string; reg_no: string; name: string; email: string; department_id: string };

/** Mirrors the SQL function student_eligible(). Pages through results because Supabase returns 1000 rows at most. */
export async function eligibleStudents(db: ReturnType<typeof createAdminClient>, c: Criteria): Promise<Eligible[]> {
  const out: Eligible[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from("students").select("id, reg_no, name, email, department_id").order("reg_no").range(from, from + 999);
    if (!c.include_inactive) q = q.eq("status", "active");
    if (!c.send_to_all) {
      if (c.batch_years?.length) q = q.in("batch_year", c.batch_years);
      if (c.department_ids?.length) q = q.in("department_id", c.department_ids);
      if (c.min_cgpa != null) q = q.gte("cgpa", c.min_cgpa);
      if (c.max_standing_arrears != null) q = q.lte("standing_arrears", c.max_standing_arrears);
      if (c.max_history_arrears != null) q = q.lte("history_arrears", c.max_history_arrears);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return out;
  }
}

export function criteriaOf(j: Record<string, unknown>): Criteria {
  return {
    send_to_all: !!j.send_to_all,
    batch_years: (j.batch_years as number[] | null) ?? null,
    department_ids: (j.department_ids as string[] | null) ?? null,
    min_cgpa: j.min_cgpa == null ? null : Number(j.min_cgpa),
    max_standing_arrears: (j.max_standing_arrears as number | null) ?? null,
    max_history_arrears: (j.max_history_arrears as number | null) ?? null,
    include_inactive: !!j.include_inactive,
  };
}
