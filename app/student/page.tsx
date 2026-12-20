import { ComingSoon } from "@/Components/layout/ComingSoon";
import { PageHeader } from "@/Components/layout/PageHeader";

export default function StudentHome() {
  return (
    <>
      <PageHeader title="My placement profile" description="Your details come from your department. Ask for a correction if anything is wrong." />
      <ComingSoon items={["View your profile and request corrections", "Upload your photo and resume", "See jobs you are eligible for and apply", "Track your application status"]} />
    </>
  );
}
