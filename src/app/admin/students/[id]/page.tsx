import { notFound } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StudentProfile from "@/components/StudentProfile";
import { ResetStudentPassword } from "@/components/ResetStudentPassword";

export default async function StudentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("admin");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!student) notFound();
  return (
    <>
      <p><Link href="/admin/students">← Students</Link></p>
      <h1>{student.name}</h1>
      <StudentProfile student={student} />
      <ResetStudentPassword id={student.id} regNo={student.reg_no} ok={ok} error={error} />
    </>
  );
}
