import { AppShell } from "@/Components/layout/AppShell";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/departments", label: "Departments" },
  { href: "/admin/staff", label: "Staff accounts" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AppShell home="/admin" portal="Admin portal" nav={NAV}>
      {children}
    </AppShell>
  );
}
