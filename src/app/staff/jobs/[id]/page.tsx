import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import ApplicantsTable from "@/components/ApplicantsTable";

export default async function StaffJobDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile("staff");
  const { id } = await params;
  const supabase = await createClient();
  const { data: job } = await supabase.from("jobs").select("id, title, company, description, deadline, apply_link").eq("id", id).maybeSingle();
  if (!job) notFound();
  return (
    <>
      <p><Link href="/staff/jobs">← Jobs</Link></p>
      <h1>{job.title} · {job.company}</h1>
      <div className="card" style={{ whiteSpace: "pre-wrap" }}>{job.description ?? "No description."}</div>
      <ApplicantsTable jobId={job.id} />
    </>
  );
}
