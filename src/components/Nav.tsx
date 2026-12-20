import Link from "next/link";
import { logout } from "@/app/login/actions";
import type { Profile } from "@/lib/auth";

export function Nav({ profile }: { profile: Profile }) {
  return (
    <header className="top">
      <strong>JJCET Placement</strong>
      {profile.role === "admin" && (
        <>
          <Link href="/admin">Home</Link>
          <Link href="/admin/departments">Departments</Link>
          <Link href="/admin/staff">Staff</Link>
        </>
      )}
      <span className="sp" />
      <span>{profile.full_name} ({profile.role})</span>
      <form action={logout}><button className="link" type="submit">Sign out</button></form>
    </header>
  );
}
