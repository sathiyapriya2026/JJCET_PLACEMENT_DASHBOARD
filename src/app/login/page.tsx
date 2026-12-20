import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="login">
      <div className="card">
        <h1>JJCET Placement Dashboard</h1>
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
    </main>
  );
}
