import { AppShell } from "@/Components/layout/AppShell";

const NAV = [{ href: "/student", label: "My profile" }];

export default function StudentLayout({ children }: LayoutProps<"/student">) {
  return (
    <AppShell home="/student" portal="Student portal" nav={NAV}>
      {children}
    </AppShell>
  );
}
