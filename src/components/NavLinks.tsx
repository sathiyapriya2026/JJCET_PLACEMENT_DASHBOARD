"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Navy navigation bar. The current section is marked for screen readers and with a gold underline. */
export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  const home = links[0]?.[0];
  return (
    <nav className="links" aria-label="Main">
      <div>
        {links.map(([href, label]) => {
          const active = href === home ? path === href : path === href || path.startsWith(`${href}/`);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined}>{label}</Link>;
        })}
      </div>
    </nav>
  );
}
