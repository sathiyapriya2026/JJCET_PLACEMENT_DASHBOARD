import Link from "next/link";
import type { ReactNode } from "react";
import { NavLinks, type NavItem } from "@/Components/layout/NavLinks";
import { UserMenu } from "@/Components/layout/UserMenu";

type Props = { home: string; portal: string; nav: NavItem[]; children: ReactNode };

/** Header with college name, role navigation and the user menu, around the page content. */
export function AppShell({ home, portal, nav, children }: Props) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-50">
      <header className="bg-blue-800 text-white shadow">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href={home} className="leading-tight">
            <span className="block text-lg font-semibold tracking-tight">JJCET Placement Cell</span>
            <span className="block text-xs text-blue-100">{portal}</span>
          </Link>
          <UserMenu />
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-2">
          <NavLinks items={nav} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
