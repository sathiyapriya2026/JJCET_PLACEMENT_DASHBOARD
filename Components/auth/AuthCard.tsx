import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-blue-800 to-blue-950 px-4 py-10">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">JJCET Placement Cell</p>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 mb-5 text-sm text-slate-600">{subtitle}</p>
        {children}
      </div>
    </main>
  );
}
