import "server-only";

/** Password set on every admin-triggered reset. Lives in env so it is not committed. */
export function defaultPassword(): string {
  const pw = process.env.DEFAULT_PASSWORD;
  if (!pw || pw.length < 8) throw new Error("DEFAULT_PASSWORD is missing or shorter than 8 characters");
  return pw;
}
