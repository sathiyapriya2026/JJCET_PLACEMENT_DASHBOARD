import { AppShell } from "@/Components/layout/AppShell";

const NAV = [{ href: "/staff", label: "Overview" }];

export default function StaffLayout({ children }: LayoutProps<"/staff">) {
  return (
    <AppShell home="/staff" portal="Department staff portal" nav={NAV}>
      {children}
    </AppShell>
  );
}
