import type { Metadata } from "next";
import { StaffManager } from "@/Components/admin/StaffManager";
import { PageHeader } from "@/Components/layout/PageHeader";

export const metadata: Metadata = { title: "Staff accounts · JJCET Placement" };

export default function StaffAccountsPage() {
  return (
    <>
      <PageHeader title="Staff accounts" description="Each staff member manages the students of one department." />
      <StaffManager />
    </>
  );
}
