import { ComingSoon } from "@/Components/layout/ComingSoon";
import { PageHeader } from "@/Components/layout/PageHeader";

export default function StaffHome() {
  return (
    <>
      <PageHeader title="Staff overview" description="You can manage the students of your department here." />
      <ComingSoon items={["Upload students from Excel, with preview and error report", "Student list with search and filters", "Approve or reject student edit requests", "Applicants per job, with status updates and Excel download"]} />
    </>
  );
}
