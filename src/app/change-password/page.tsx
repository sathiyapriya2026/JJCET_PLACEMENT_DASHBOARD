import { changePassword } from "./actions";

const messages: Record<string, string> = {
  short: "Password must be at least 8 characters.",
  mismatch: "Passwords do not match.",
  failed: "Could not change the password. Try a different one.",
};

export default async function ChangePassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="login">
      <div className="card">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
        <img className="logo" src="/jjcet-logo.png" alt="JJ College of Engineering and Technology" width={410} height={103} />
        <p className="tag">Placement Cell</p>
        <h1>Set a new password</h1>
        <p>You must change your starting password before continuing.</p>
        {error && <div className="msg err">{messages[error] ?? "Something went wrong."}</div>}
        <form action={changePassword}>
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
          <label htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" />
          <button type="submit">Save password</button>
        </form>
      </div>
    </main>
  );
}
