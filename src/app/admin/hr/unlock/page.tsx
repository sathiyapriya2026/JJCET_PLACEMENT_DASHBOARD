import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { hrIsOpen } from "@/lib/hr-pin";
import { unlockHr } from "@/actions/hr";

export default async function Unlock({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireProfile("admin");
  if (await hrIsOpen(me.id)) redirect("/admin/hr");
  const { error, ok } = await searchParams;
  return (
    <>
      <h1>HR Connect</h1>
      <div className="card" style={{ maxWidth: 420 }}>
        <h2>Enter your PIN</h2>
        <p style={{ color: "var(--muted)", fontSize: 14, marginTop: -4 }}>HR contacts are private. Enter the 4-digit PIN to open this page.</p>
        {ok === "locked" && <div className="msg ok">HR Connect is locked.</div>}
        {error === "wrong" && <div className="msg err">Wrong PIN. Try again.</div>}
        {error === "locked" && <div className="msg err">Too many wrong tries. Try again in 15 minutes.</div>}
        <form action={unlockHr}>
          <label htmlFor="pin">PIN</label>
          <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="off" required autoFocus
            style={{ letterSpacing: ".6em", fontSize: 22, textAlign: "center" }} />
          <button type="submit" style={{ marginTop: 14 }}>Open HR Connect</button>
        </form>
      </div>
    </>
  );
}
