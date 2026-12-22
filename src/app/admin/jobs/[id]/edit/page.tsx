import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import JobForm from "@/components/JobForm";

export default async function EditJob({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile("admin");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: job }, { data: depts }, { data: b }] = await Promise.all([
    supabase.from("jobs").select("*").eq("id", id).maybeSingle(),
    supabase.from("departments").select("id, code").order("code"),
    supabase.from("students").select("batch_year").order("batch_year", { ascending: false }).limit(5000),
  ]);
  if (!job) notFound();
  const years = [...new Set(b?.map((x) => x.batch_year))];
  // Dates are stored as an instant; the form wants the calendar day in India.
  const deadline = job.deadline ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(job.deadline)) : "";
  return (
    <>
      <p><Link href={`/admin/jobs/${job.id}`}>← {job.company}</Link></p>
      <h1>Edit job</h1>
      <p style={{ color: "var(--muted)", marginTop: -8, maxWidth: "70ch" }}>
        Changes apply from now on. Emails already queued or sent are not changed, and students who have applied stay on the list.
      </p>
      <JobForm
        depts={depts ?? []} years={[...new Set([...years, ...(job.batch_years ?? [])])].sort((a, b) => b - a)}
        initial={{
          id: job.id, title: job.title, company: job.company, description: job.description ?? "", apply_link: job.apply_link ?? "", deadline,
          send_to_all: job.send_to_all, batch_years: job.batch_years ?? [], department_ids: job.department_ids ?? [],
          min_cgpa: job.min_cgpa == null ? "" : String(job.min_cgpa), max_standing_arrears: job.max_standing_arrears == null ? "" : String(job.max_standing_arrears),
          max_history_arrears: job.max_history_arrears == null ? "" : String(job.max_history_arrears), include_inactive: job.include_inactive,
        }}
      />
    </>
  );
}
