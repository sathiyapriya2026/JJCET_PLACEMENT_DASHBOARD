"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const I = (d: string) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const icons: Record<string, React.ReactNode> = {
  Home: I("M3 11.5 12 4l9 7.5M5.5 10v10h13V10"),
  Departments: I("M4 20V6l8-3 8 3v14M9 20v-4h6v4M8.5 9.5h2m3 0h2m-7 3.5h2m3 0h2"),
  Staff: I("M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.2a3 3 0 0 0-2.3-2.9M15.5 5.2a3 3 0 0 1 0 5.6"),
  Students: I("M2 9.5 12 5l10 4.5-10 4.5zM6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5M22 9.5V15"),
  Eligibility: I("M3 5h18l-7.5 8.5V19l-3 1.5v-7z"),
  "Sub admins": I("M12 3 4.5 6v5.5c0 4.4 3.1 8 7.5 9.5 4.4-1.5 7.5-5.1 7.5-9.5V6zM9.5 12l2 2 3.5-4"),
  Companies: I("M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 9h5a1 1 0 0 1 1 1v11M3 21h18M8 8h2M8 12h2M8 16h2"),
  Requests: I("M4 13h4l1.5 3h5L16 13h4M4 13V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"),
  Jobs: I("M4 8h16a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a1 1 0 0 1 1-1M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"),
  "HR Connect": I("M4 5h16v11H9l-5 4zM8 9.5h8M8 12.5h5"),
  "Audit log": I("M8 4h8M9 2.5h6v3H9zM6 4.5H5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-1M8 11h8M8 15h5"),
  "My profile": I("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20a7.5 7.5 0 0 1 15 0"),
};

/** Sidebar navigation. The current section is marked for screen readers and with a gold bar. */
export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  const home = links[0]?.[0];
  return (
    <nav className="links" aria-label="Main">
      {links.map(([href, label]) => {
        const active = href === home ? path === href : path === href || path.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            {icons[label]}<span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
