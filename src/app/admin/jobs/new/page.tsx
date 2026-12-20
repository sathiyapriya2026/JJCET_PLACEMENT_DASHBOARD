import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import JobForm from "@/components/JobForm";

export default async function NewJob() {
  await requireProfile("admin");
  const supabase = await createClient();
  const [{ data: depts }, { data: b }] = await Promise.all([
    supabase.from("departments").select("id, code").order("code"),
    supabase.from("students").select("batch_year").order("batch_year", { ascending: false }).limit(5000),
  ]);
  const years = [...new Set(b?.map((x) => x.batch_year))];
  return (<><p><Link href="/admin/jobs">← Jobs</Link></p><h1>Post a job</h1><JobForm depts={depts ?? []} years={years} /></>);
}
