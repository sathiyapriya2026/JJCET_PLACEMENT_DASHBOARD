import Link from "next/link";
import { logout } from "@/app/login/actions";
import type { Profile } from "@/lib/auth";
import { NavLinks } from "@/components/NavLinks";

const links: Record<Profile["role"], [string, string][]> = {
  admin: [["/admin", "Home"], ["/admin/departments", "Departments"], ["/admin/staff", "Staff"], ["/admin/students", "Students"], ["/admin/requests", "Requests"], ["/admin/jobs", "Jobs"], ["/admin/audit", "Audit log"]],
  staff: [["/staff", "Home"], ["/staff/students", "Students"], ["/staff/requests", "Requests"], ["/staff/jobs", "Jobs"]],
  student: [["/student", "My profile"], ["/student/jobs", "Jobs"]],
};

const portal: Record<Profile["role"], string> = { admin: "Admin portal", staff: "Department staff portal", student: "Student portal" };

export function Nav({ profile }: { profile: Profile }) {
  return (
    <>
      <header className="top">
        <div className="bar">
          <Link href={`/${profile.role}`} className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static logo, no optimisation needed */}
            <img src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={183} height={46} />
            <span>Placement Cell<small>{portal[profile.role]}</small></span>
          </Link>
          <span className="sp" />
          <span className="who">{profile.full_name} ({profile.role})</span>
          <form action={logout}><button className="link" type="submit">Sign out</button></form>
        </div>
      </header>
      <NavLinks links={links[profile.role]} />
    </>
  );
}
