import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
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
          <h1>Sign in</h1>
          <p className="sub">Use your register number. Staff and admins use their email.</p>
        {error && (
          <div className="msg err">
            {error === "noprofile"
              ? "Your account has no profile. Contact the placement cell."
              : error === "locked"
                ? "Too many failed attempts. Try again in 15 minutes."
                : error === "unavailable"
                  ? "Sign-in is temporarily unavailable. Contact the placement cell."
                  : "Wrong username or password."}
          </div>
        )}
        <form action={login}>
          <label htmlFor="username">Reg no (students) or email (staff/admin)</label>
          <input id="username" name="username" required autoComplete="username" />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" />
          <button type="submit">Sign in</button>
        </form>
        </div>
      </section>
    </main>
  );
}
