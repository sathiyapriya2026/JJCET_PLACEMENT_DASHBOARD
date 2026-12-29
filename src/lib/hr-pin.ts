import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";

const COOKIE = "hr_unlock";
const OPEN_MINUTES = 30;

/** The 4-digit PIN. Set HR_CONNECT_PIN to change it; until then it is 6768. */
export function hrPin() {
  const p = process.env.HR_CONNECT_PIN;
  return p && /^\d{4}$/.test(p) ? p : "6768";
}

const sign = (v: string) => crypto.createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "hr").update(v).digest("hex");

export function pinMatches(input: string) {
  const a = Buffer.from(input), b = Buffer.from(hrPin());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Opens HR Connect for this admin for a while. The cookie is signed, tied to the admin and expires on its own. */
export async function openHr(uid: string) {
  const exp = Date.now() + OPEN_MINUTES * 60_000;
  const v = `${uid}.${exp}`;
  (await cookies()).set(COOKIE, `${v}.${sign(v)}`, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: OPEN_MINUTES * 60 });
}

export async function closeHr() { (await cookies()).delete(COOKIE); }

export async function hrIsOpen(uid: string) {
  const raw = (await cookies()).get(COOKIE)?.value;
  const [id, exp, sig] = raw?.split(".") ?? [];
  if (!id || !exp || !sig || id !== uid || Number(exp) < Date.now()) return false;
  const want = sign(`${id}.${exp}`);
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}

/** Every HR Connect page and action starts here: an admin who has entered the PIN. */
export async function requireHr() {
  const me = await requireProfile("admin");
  if (!(await hrIsOpen(me.id))) redirect("/admin/hr/unlock");
  return me;
}
