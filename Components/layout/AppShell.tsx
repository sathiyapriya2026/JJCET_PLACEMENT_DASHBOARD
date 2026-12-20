import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { NavLinks, type NavItem } from "@/Components/layout/NavLinks";
import { UserMenu } from "@/Components/layout/UserMenu";

type Props = { home: string; portal: string; nav: NavItem[]; children: ReactNode };

/** College logo bar, red band, navy role navigation, then the page content. */
export function AppShell({ home, portal, nav, children }: Props) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-slate-50">
      <header className="shadow">
        <div className="bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2">
            <Link href={home} className="flex items-center gap-4">
              <Image src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={205} height={52} priority className="h-11 w-auto sm:h-13" />
              <span className="hidden border-l-2 border-gold-500 pl-4 leading-tight md:block">
                <span className="block text-base font-semibold text-brand-800">Placement Cell</span>
                <span className="block text-xs font-medium text-jjred-700">{portal}</span>
              </span>
            </Link>
            <UserMenu />
          </div>
        </div>
        <div className="h-1 bg-jjred-600" />
        <div className="bg-brand-800">
          <div className="mx-auto max-w-6xl px-4 py-1.5">
            <NavLinks items={nav} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
