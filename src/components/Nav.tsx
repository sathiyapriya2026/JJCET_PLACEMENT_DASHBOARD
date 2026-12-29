import Link from "next/link";
import { logout } from "@/app/login/actions";
import { isSuperAdmin, type Profile } from "@/lib/auth";
import { NavLinks } from "@/components/NavLinks";

const links: Record<Profile["role"], [string, string][]> = {
  admin: [["/admin", "Home"], ["/admin/departments", "Departments"], ["/admin/staff", "Staff"], ["/admin/students", "Students"], ["/admin/eligibility", "Eligibility"], ["/admin/companies", "Companies"], ["/admin/requests", "Requests"], ["/admin/jobs", "Jobs"], ["/admin/hr", "HR Connect"]],
  staff: [["/staff", "Home"], ["/staff/students", "Students"], ["/staff/requests", "Requests"], ["/staff/jobs", "Jobs"]],
  student: [["/student", "My profile"], ["/student/jobs", "Jobs"]],
};

const portal: Record<Profile["role"], string> = { admin: "Admin portal", staff: "Department staff portal", student: "Student portal" };
const initials = (name: string) => name.replace(/[^A-Za-z. ]/g, "").split(/[ .]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

export function Nav({ profile }: { profile: Profile }) {
  const main = isSuperAdmin(profile);
  // Sub admins get everything except sub admin management and the audit log.
  const navLinks = profile.role === "admin" && main
    ? [...links.admin, ["/admin/subadmins", "Sub admins"], ["/admin/audit", "Audit log"]] as [string, string][]
    : links[profile.role];
  return (
    <header className="side">
      <Link href={`/${profile.role}`} className="brand">
        <span className="logo-tile">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo, no optimisation needed */}
          <img src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={183} height={46} />
        </span>
        <span className="portal">Placement Cell<small>{profile.role === "admin" && !main ? "Sub-admin portal" : portal[profile.role]}</small></span>
      </Link>
      <NavLinks links={navLinks} />
      <div className="who">
        <span className="avatar" aria-hidden="true">{initials(profile.full_name)}</span>
        <span className="name">{profile.full_name}<small>{profile.role === "admin" ? (main ? "Admin" : "Sub admin") : profile.role}</small></span>
        <form action={logout}><button className="link" type="submit">Sign out</button></form>
      </div>
    </header>
  );
}
