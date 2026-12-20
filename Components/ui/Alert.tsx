import type { ReactNode } from "react";

type Tone = "error" | "success" | "info" | "warning";

const TONES: Record<Tone, { box: string; label: string }> = {
  error: { box: "border-red-200 bg-red-50 text-red-800", label: "Error" },
  success: { box: "border-green-200 bg-green-50 text-green-800", label: "Done" },
  info: { box: "border-brand-200 bg-brand-50 text-brand-800", label: "Note" },
  warning: { box: "border-amber-200 bg-amber-50 text-amber-900", label: "Important" },
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-md border px-4 py-3 text-sm ${t.box}`}>
      <span className="font-semibold">{t.label}: </span>
      {children}
    </div>
  );
}
