import { changePassword } from "./actions";

const messages: Record<string, string> = {
  short: "Password must be at least 8 characters.",
  mismatch: "Passwords do not match.",
  failed: "Could not change the password. Try a different one.",
};

export default async function ChangePassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="auth">
      <section className="hero">
        <span className="logo-tile">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
          <img src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={410} height={103} />
        </span>
        <div>
          <h2><span>Innovate.</span><span>Transform.</span><span>Inspire.</span></h2>
          <p>The JJCET Placement Cell in one place. Apply to campus drives, follow your applications and keep your profile ready for recruiters.</p>
        </div>
      </section>
      <section className="panel">
        <div className="card">
          <h1>Set a new password</h1>
          <p className="sub">Choose a new password before you continue. Use at least 8 characters.</p>
        {error && <div className="msg err">{messages[error] ?? "Something went wrong."}</div>}
        <form action={changePassword}>
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
          <label htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" />
          <button type="submit">Save password</button>
        </form>
        </div>
      </section>
    </main>
  );
}
