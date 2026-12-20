import { notFound } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StudentProfile from "@/components/StudentProfile";

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireProfile("staff");
  const { id } = await params;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!student) notFound();
  return (
    <>
      <p><Link href="/staff/students">← Students</Link></p>
      <h1>{student.name}</h1>
      <StudentProfile student={student} />
    </>
  );
}
