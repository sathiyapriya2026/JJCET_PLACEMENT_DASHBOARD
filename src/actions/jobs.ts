"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { eligibleStudents, criteriaOf, type Criteria } from "@/lib/eligibility";
import { enqueue, sendBatch, siteUrl } from "@/lib/mail";

export type JobInput = Criteria & {
  title: string; company: string; description: string; apply_link: string; deadline: string; // deadline: yyyy-mm-dd or ""
};

const numOrNull = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));

function clean(c: Criteria): Criteria {
  return {
    send_to_all: !!c.send_to_all,
    batch_years: c.batch_years?.length ? c.batch_years.map(Number).filter(Number.isInteger) : null,
    department_ids: c.department_ids?.length ? c.department_ids : null,
    min_cgpa: numOrNull(c.min_cgpa),
    max_standing_arrears: numOrNull(c.max_standing_arrears),
    max_history_arrears: numOrNull(c.max_history_arrears),
    include_inactive: !!c.include_inactive,
  };
}

/** Preview before anything is created or sent: how many students match, split by department, plus a sample. */
export async function previewEligible(c: Criteria) {
  await requireProfile("admin");
  const db = createAdminClient();
  const [list, { data: depts }] = await Promise.all([eligibleStudents(db, clean(c)), db.from("departments").select("id, code").order("code")]);
  const per = new Map<string, number>();
  list.forEach((s) => per.set(s.department_id, (per.get(s.department_id) ?? 0) + 1));
  return {
    count: list.length,
    byDept: (depts ?? []).filter((d) => per.has(d.id)).map((d) => ({ code: d.code, count: per.get(d.id)! })),
    sample: list.slice(0, 5).map((s) => `${s.reg_no} – ${s.name}`),
  };
}

/** Checks a job form and returns the row to save, or the message to show. */
function jobRow(input: JobInput): { error: string } | { row: Record<string, unknown> } {
  const title = input.title?.trim(), company = input.company?.trim();
  if (!title || !company) return { error: "Title and company are required." };
  const link = input.apply_link?.trim();
  if (link && !/^https?:\/\//i.test(link)) return { error: "Apply link must start with http:// or https://" };
  const c = clean(input);
  if (!c.send_to_all && !c.batch_years && !c.department_ids && c.min_cgpa == null && c.max_standing_arrears == null && c.max_history_arrears == null)
    return { error: "Choose some eligibility rules, or tick “All students”." };
  return {
    row: {
      title, company, description: input.description?.trim() || null, apply_link: link || null,
      deadline: input.deadline ? new Date(`${input.deadline}T23:59:59+05:30`).toISOString() : null, ...c,
    },
  };
}

export async function createJob(input: JobInput): Promise<{ error: string }> {
  const me = await requireProfile("admin");
  const v = jobRow(input);
  if ("error" in v) return v;
  const { data, error } = await createAdminClient().from("jobs").insert({ ...v.row, created_by: me.id }).select("id").single();
  if (error) return { error: "Could not save the job." };
  await logAudit({ actor_id: me.id, action: "job_created", entity: "job", entity_id: data.id, details: { title: v.row.title, company: v.row.company } });
  revalidatePath("/admin/jobs");
  redirect(`/admin/jobs/${data.id}`);
}

/** Saves changes to a posted job. Mails already queued or sent are not touched, and existing applications stay. */
export async function updateJob(id: string, input: JobInput): Promise<{ error: string }> {
  const me = await requireProfile("admin");
  const v = jobRow(input);
  if ("error" in v) return v;
  const { data, error } = await createAdminClient().from("jobs").update(v.row).eq("id", id).select("id").maybeSingle();
  if (error || !data) return { error: "Could not save the changes." };
  await logAudit({ actor_id: me.id, action: "job_edited", entity: "job", entity_id: id, details: { title: v.row.title, company: v.row.company } });
  revalidatePath("/admin/jobs");
  revalidatePath(`/admin/jobs/${id}`);
  redirect(`/admin/jobs/${id}?ok=updated`);
}

/** Deletes a job with its applications and any emails still waiting in the queue. */
export async function deleteJob(formData: FormData) {
  const me = await requireProfile("admin");
  const id = String(formData.get("id") ?? "");
  const db = createAdminClient();
  const { data: job } = await db.from("jobs").select("title, company").eq("id", id).maybeSingle();
  if (!job) redirect("/admin/jobs");
  const { error } = await db.from("jobs").delete().eq("id", id);
  if (error) redirect(`/admin/jobs/${id}?error=deletefailed`);
  await logAudit({ actor_id: me.id, action: "job_deleted", entity: "job", entity_id: id, details: { title: job.title, company: job.company } });
  revalidatePath("/admin/jobs");
  revalidatePath("/admin/companies");
  redirect("/admin/jobs?ok=deleted");
}

/** Puts the announcement mails for a job in the queue: eligible students, the HODs and the staff of the targeted departments. */
export async function queueJobEmails(formData: FormData) {
  const me = await requireProfile("admin");
  const id = String(formData.get("id") ?? "");
  const db = createAdminClient();
  const { data: job } = await db.from("jobs").select("*").eq("id", id).single();
  if (!job) redirect("/admin/jobs");
  if (job.emails_queued_at) redirect(`/admin/jobs/${id}?error=alreadyqueued`);

  const c = criteriaOf(job);
  const students = await eligibleStudents(db, c);
  const { data: depts } = await db.from("departments").select("id, code, hod_name, hod_email");
  const target = (depts ?? []).filter((d) => c.send_to_all || !c.department_ids || c.department_ids.includes(d.id));
  const targetIds = new Set(target.map((d) => d.id));

  const { data: staffProfiles } = await db.from("profiles").select("id, department_id").eq("role", "staff");
  const staffEmails: string[] = [];
  for (const p of (staffProfiles ?? []).filter((p) => p.department_id && targetIds.has(p.department_id))) {
    const { data } = await db.auth.admin.getUserById(p.id);
    if (data.user?.email) staffEmails.push(data.user.email);
  }

  const link = `${siteUrl()}/student/jobs`;
  const details = [
    `Company: ${job.company}`, `Role: ${job.title}`,
    job.deadline ? `Apply before: ${new Date(job.deadline).toLocaleDateString("en-IN")}` : null,
    job.description ? `\n${job.description}` : null,
  ].filter(Boolean).join("\n");
  const subject = `New opportunity: ${job.title} at ${job.company}`;

  const seen = new Set<string>();
  const mails: { job_id: string; recipient: string; subject: string; body: string }[] = [];
  const add = (recipient: string | null | undefined, body: string) => {
    const r = recipient?.trim().toLowerCase();
    if (!r || seen.has(r)) return;
    seen.add(r);
    mails.push({ job_id: id, recipient: r, subject, body });
  };
  target.forEach((d) => add(d.hod_email, `Dear ${d.hod_name ?? "Head of Department"},\n\nA new placement opportunity has been posted for ${d.code} students.\n\n${details}\n\nEligible ${d.code} students: ${students.filter((s) => s.department_id === d.id).length}.\nApplicants will be listed in the placement dashboard.\n\nPlacement Cell, JJCET`));
  staffEmails.forEach((e) => add(e, `A new placement opportunity has been posted for your department.\n\n${details}\n\nReview applicants at ${siteUrl()}/staff/jobs\n\nPlacement Cell, JJCET`));
  students.forEach((s) => add(s.email, `Dear ${s.name},\n\nYou are eligible for a new placement opportunity.\n\n${details}\n\nLog in and apply: ${link}\n\nPlacement Cell, JJCET`));

  await enqueue(mails);
  await db.from("jobs").update({ emails_queued_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ actor_id: me.id, action: "job_emails_queued", entity: "job", entity_id: id, details: { recipients: mails.length, students: students.length } });
  revalidatePath(`/admin/jobs/${id}`);
  redirect(`/admin/jobs/${id}?ok=queued`);
}

/** Sends the next batch of queued mail. The page calls this repeatedly until nothing is pending. */
export async function processEmailBatch() {
  const me = await requireProfile("admin");
  const r = await sendBatch();
  if (r.sent || r.failed) await logAudit({ actor_id: me.id, action: "emails_sent", entity: "email_queue", details: { sent: r.sent, failed: r.failed } });
  return r;
}

export async function retryFailedEmails(formData: FormData) {
  const me = await requireProfile("admin");
  const id = String(formData.get("id") ?? "");
  const { error } = await createAdminClient().from("email_queue").update({ status: "pending", attempts: 0, last_error: null }).eq("job_id", id).eq("status", "failed");
  if (error) console.error("[retry]", error.message);
  await logAudit({ actor_id: me.id, action: "emails_retry", entity: "job", entity_id: id });
  revalidatePath(`/admin/jobs/${id}`);
}
