import Image from "next/image";
import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-brand-800 to-brand-950 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="h-1.5 bg-jjred-600" />
        <div className="p-6">
          <Image src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={410} height={103} priority className="mx-auto h-auto w-full max-w-xs" />
          <p className="mt-4 text-center text-xs font-semibold uppercase tracking-wider text-jjred-700">Placement Cell</p>
          <h1 className="mt-3 text-xl font-semibold text-brand-900">{title}</h1>
          <p className="mt-1 mb-5 text-sm text-slate-600">{subtitle}</p>
          {children}
        </div>
      </div>
    </main>
  );
}
