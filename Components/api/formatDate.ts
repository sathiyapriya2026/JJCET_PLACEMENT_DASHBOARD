const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

/** Formats an ISO date as DD MMM YYYY in IST. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return formatter.format(new Date(iso));
}
