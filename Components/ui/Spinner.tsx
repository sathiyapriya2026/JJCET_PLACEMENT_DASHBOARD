export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-6 text-sm text-slate-500">
      <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-brand-700 border-t-transparent" />
      {label}…
    </div>
  );
}
