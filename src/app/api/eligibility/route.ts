import writeExcelFile from "write-excel-file/node";
import { createClient } from "@/lib/supabase/server";
import { applyFilters, parseFilters, studentsWithOffers, SELECT, type RawParams } from "@/lib/student-filters";

// Excel download of the students that match the Eligibility page filters. Admin only.
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role, must_change_password").eq("id", user.id).single();
  if (!me || me.role !== "admin") return new Response("Forbidden", { status: 403 });
  if (me.must_change_password) return new Response("Change your password first", { status: 403 });

  const raw: RawParams = {};
  for (const [k, v] of new URL(req.url).searchParams) raw[k] = [...((raw[k] as string[] | undefined) ?? []), v];
  const f = parseFilters(raw);
  const offerIds = f.offers ? await studentsWithOffers(supabase) : [];

  type Row = Record<string, string | number | null> & { id: string };
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await applyFilters(supabase.from("students").select(SELECT), f, offerIds).order("reg_no").range(from, from + 999);
    if (error) return new Response(error.message, { status: 500 });
    rows.push(...((data ?? []) as unknown as Row[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  const [{ data: depts }, { data: sel }] = await Promise.all([
    supabase.from("departments").select("id, code"),
    supabase.from("applications").select("student_id, jobs(company)").eq("status", "selected").limit(10000),
  ]);
  const code = new Map(depts?.map((d) => [d.id, d.code]));
  const offers = new Map<string, string[]>();
  for (const a of sel ?? []) {
    const job = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
    offers.set(a.student_id, [...(offers.get(a.student_id) ?? []), job?.company ?? "Unknown"]);
  }

  const head = ["Reg no", "Name", "Department", "Batch", "Section", "Email", "Phone", "10th %", "12th %", "Diploma %", "CGPA", "Standing arrears", "History arrears", "Certifications", "Status", "No of offers", "Companies placed", "Resume uploaded"]
    .map((value) => ({ value, fontWeight: "bold" as const }));
  const body = rows.map((s) => [
    s.reg_no, s.name, code.get(s.department_id as string) ?? "", s.batch_year, s.section ?? "", s.email, s.phone, s.tenth_pct ?? "", s.twelfth_pct ?? "", s.diploma_pct ?? "",
    s.cgpa ?? "", s.standing_arrears, s.history_arrears, s.certifications ?? "", s.status, offers.get(s.id)?.length ?? 0, offers.get(s.id)?.join(", ") ?? "", s.resume_path ? "Yes" : "No",
  ].map((value) => ({ value: value as string | number })));
  const buf = await writeExcelFile([head, ...body]).toBuffer();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="eligible_students.xlsx"',
    },
  });
}
