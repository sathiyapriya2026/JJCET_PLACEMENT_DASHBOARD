import { requireProfile } from "@/lib/auth";
import StudentList, { type ListParams } from "@/components/StudentList";
import UploadStudents from "@/components/UploadStudents";
import { createClient } from "@/lib/supabase/server";

export default async function Students({ searchParams }: { searchParams: Promise<ListParams> }) {
  const me = await requireProfile("admin");
  const params = await searchParams;
  const supabase = await createClient();
  const dept = me.department_id
    ? (await supabase.from("departments").select("code").eq("id", me.department_id).single()).data?.code
    : undefined;
  return (
    <>
      <h1>Students</h1>
      <UploadStudents defaultBatch={new Date().getFullYear() + 1} deptCode={dept} />
      <StudentList me={me} base="/admin" params={params} />
    </>
  );
}
