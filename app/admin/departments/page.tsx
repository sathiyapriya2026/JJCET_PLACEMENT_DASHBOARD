import type { Metadata } from "next";
import { DepartmentsManager } from "@/Components/admin/DepartmentsManager";
import { PageHeader } from "@/Components/layout/PageHeader";

export const metadata: Metadata = { title: "Departments · JJCET Placement" };

export default function DepartmentsPage() {
  return (
    <>
      <PageHeader title="Departments" description="The code must match the DEPARTMENT column in the student Excel sheet." />
      <DepartmentsManager />
    </>
  );
}
