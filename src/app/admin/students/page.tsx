import StudentList, { type ListParams } from "@/components/StudentList";
import UploadStudents from "@/components/UploadStudents";

// Server actions run under this page, so allow the full Hobby-plan limit for bulk imports.
export const maxDuration = 60;

export default async function Students({ searchParams }: { searchParams: Promise<ListParams> }) {
  const params = await searchParams;
  // Access is checked inside StudentList (alongside its queries) and by the admin layout.
  return (
    <>
      <h1>Students</h1>
      <UploadStudents defaultBatch={new Date().getFullYear() + 1} />
      <StudentList role="admin" base="/admin" params={params} />
    </>
  );
}
