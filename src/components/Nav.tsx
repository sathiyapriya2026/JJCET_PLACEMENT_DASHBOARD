import Link from "next/link";
import { logout } from "@/app/login/actions";
import type { Profile } from "@/lib/auth";

const links: Record<Profile["role"], [string, string][]> = {
  admin: [["/admin", "Home"], ["/admin/departments", "Departments"], ["/admin/staff", "Staff"], ["/admin/students", "Students"], ["/admin/requests", "Requests"], ["/admin/jobs", "Jobs"], ["/admin/audit", "Audit log"]],
  staff: [["/staff", "Home"], ["/staff/students", "Students"], ["/staff/requests", "Requests"], ["/staff/jobs", "Jobs"]],
  student: [["/student", "My profile"], ["/student/jobs", "Jobs"]],
};

export function Nav({ profile }: { profile: Profile }) {
  return (
    <header className="top">
      <strong>JJCET Placement</strong>
      {links[profile.role].map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
      <span className="sp" />
      <span>{profile.full_name} ({profile.role})</span>
      <form action={logout}><button className="link" type="submit">Sign out</button></form>
    </header>
  );
}
