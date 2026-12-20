import writeExcelFile from "write-excel-file/node";
import { createClient } from "@/lib/supabase/server";
import { signedUrls } from "@/lib/storage";

// Excel download of a job's applicants. Row-level security limits staff to their own department.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role, must_change_password").eq("id", user.id).single();
  if (!me || !["admin", "staff"].includes(me.role)) return new Response("Forbidden", { status: 403 });
  if (me.must_change_password) return new Response("Change your password first", { status: 403 });

  const [{ data: job }, { data: apps }, { data: depts }] = await Promise.all([
    supabase.from("jobs").select("title, company").eq("id", id).maybeSingle(),
    supabase.from("applications").select("status, applied_at, students(reg_no, name, department_id, batch_year, email, phone, cgpa, standing_arrears, history_arrears, resume_path)").eq("job_id", id).order("applied_at"),
    supabase.from("departments").select("id, code"),
  ]);
  if (!job) return new Response("Not found", { status: 404 });
  const code = new Map(depts?.map((d) => [d.id, d.code]));
  type St = { reg_no: string; name: string; department_id: string; batch_year: number; email: string; phone: string; cgpa: number | null; standing_arrears: number; history_arrears: number; resume_path: string | null };
  const rows = (apps ?? []).map((a) => ({ a, s: a.students as unknown as St })).filter((r) => r.s);
  const links = await signedUrls("resumes", rows.map((r) => r.s.resume_path));

  const head = ["Reg no", "Name", "Department", "Batch", "Email", "Phone", "CGPA", "Standing arrears", "History arrears", "Status", "Applied on", "Resume link (valid 1 hour)"]
    .map((value) => ({ value, fontWeight: "bold" as const }));
  const body = rows.map(({ a, s }) => [
    s.reg_no, s.name, code.get(s.department_id) ?? "", s.batch_year, s.email, s.phone, s.cgpa ?? "", s.standing_arrears, s.history_arrears,
    a.status, new Date(a.applied_at).toLocaleDateString("en-IN"), links.get(s.resume_path ?? "") ?? "",
  ].map((value) => ({ value: value as string | number })));
  const buf = await writeExcelFile([head, ...body]).toBuffer();

  const name = `${job.company}_${job.title}_applicants`.replace(/[^A-Za-z0-9]+/g, "_");
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
    },
  });
}
