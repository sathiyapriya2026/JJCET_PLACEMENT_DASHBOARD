"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile, requireAnyRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { enqueue, siteUrl } from "@/lib/mail";

async function emailOf(db: ReturnType<typeof createAdminClient>, userId: string) {
  const { data } = await db.auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}

export async function applyToJob(formData: FormData) {
  const me = await requireProfile("student");
  const jobId = String(formData.get("id") ?? "");
  const supabase = await createClient();
  // Row-level security only returns jobs this student is eligible for.
  const { data: job } = await supabase.from("jobs").select("id, title, company, apply_link, deadline").eq("id", jobId).maybeSingle();
  if (!job) redirect("/student/jobs?error=noteligible");
  if (job.deadline && new Date(job.deadline) < new Date()) redirect("/student/jobs?error=closed");

  const db = createAdminClient();
  const { data: st } = await db.from("students").select("id, name, reg_no, department_id").eq("user_id", me.id).single();
  if (!st) redirect("/student/jobs?error=nostudent");

  const { count: before } = await db.from("applications").select("id, students!inner(department_id)", { count: "exact", head: true })
    .eq("job_id", jobId).eq("students.department_id", st.department_id);
  const { error } = await db.from("applications").insert({ job_id: jobId, student_id: st.id });
  const duplicate = error?.code === "23505";
  if (error && !duplicate) { console.error("[apply]", error.message); redirect("/student/jobs?error=failed"); }

  if (!error) {
    await logAudit({ actor_id: me.id, action: "applied", entity: "job", entity_id: jobId, details: { reg_no: st.reg_no } });
    // One heads-up per job and department when its first applicant arrives, to stay inside daily mail limits.
    if (!before) {
      const [{ data: dept }, { data: staff }, { data: admins }] = await Promise.all([
        db.from("departments").select("code, hod_name, hod_email").eq("id", st.department_id).single(),
        db.from("profiles").select("id").eq("role", "staff").eq("department_id", st.department_id),
        db.from("profiles").select("id").eq("role", "admin"),
      ]);
      const to = new Set<string>();
      if (dept?.hod_email) to.add(dept.hod_email.toLowerCase());
      for (const p of [...(staff ?? []), ...(admins ?? [])]) { const e = await emailOf(db, p.id); if (e) to.add(e.toLowerCase()); }
      await enqueue([...to].map((recipient) => ({
        job_id: jobId, recipient, subject: `First ${dept?.code ?? ""} applicant: ${job.title} at ${job.company}`,
        body: `${st.name} (${st.reg_no}) is the first ${dept?.code ?? ""} student to apply for ${job.title} at ${job.company}.\n\nSee all applicants: ${siteUrl()}/staff/jobs/${jobId}\n\nPlacement Cell, JJCET`,
      })));
    }
  }
  revalidatePath("/student/jobs");
  // The click is recorded first, then the student is sent on to the company's own link.
  redirect(job.apply_link ?? "/student/jobs?ok=applied");
}

const STATUSES = ["applied", "shortlisted", "selected", "rejected"];

export async function updateApplicationStatus(formData: FormData) {
  const me = await requireAnyRole(["admin", "staff"]);
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !STATUSES.includes(status)) return;
  const db = createAdminClient();
  const { data: app } = await db.from("applications").select("id, job_id, status, students!inner(department_id)").eq("id", id).single();
  if (!app) return;
  const dept = (app.students as unknown as { department_id: string }).department_id;
  if (me.role === "staff" && dept !== me.department_id) return;
  const { error } = await db.from("applications").update({ status }).eq("id", id);
  if (error) { console.error("[app status]", error.message); return; }
  await logAudit({ actor_id: me.id, action: "application_status_changed", entity: "application", entity_id: id, details: { from: app.status, to: status } });
  revalidatePath(`/staff/jobs/${app.job_id}`); revalidatePath(`/admin/jobs/${app.job_id}`);
}
