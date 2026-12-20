import { notFound } from "next/navigation";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StudentProfile from "@/components/StudentProfile";
import { resetStudentPassword } from "@/actions/students";

export default async function StudentDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireProfile("staff");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!student) notFound();
  return (
    <>
      <p><Link href="/staff/students">← Students</Link></p>
      <h1>{student.name}</h1>
      {ok === "reset" && <div className="msg ok">Password reset to the default. The student must change it at next login.</div>}
      {error && <div className="msg err">{error === "audit" ? "Password reset, but the audit log entry could not be written." : "Could not reset the password."}</div>}
      <StudentProfile student={student} />
      <form action={resetStudentPassword}>
        <input type="hidden" name="id" value={student.id} />
        <button type="submit" style={{ background: "var(--muted)" }}>Reset password to default</button>
      </form>
    </>
  );
}
