import type { ReactNode } from "react";

/** Horizontally scrollable table for small screens. Pass <thead> and <tbody> as children. */
export function Table({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_th]:text-slate-600">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
