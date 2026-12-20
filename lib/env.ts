import "server-only";

/**
 * Reads an environment variable at request time. Throws a clear error when it
 * is missing, so a misconfigured deploy fails loudly instead of half-working.
 * Never read env at module load: `next build` runs without `.env.local`.
 */
export function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  }
  return value;
}

/** Domain used for the hidden login address of students: `{reg_no}@{domain}`. */
export function studentLoginDomain(): string {
  return process.env.STUDENT_LOGIN_DOMAIN || "students.jjcet.in";
}
