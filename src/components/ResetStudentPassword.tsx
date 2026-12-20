"use client";
import { resetStudentPassword } from "@/actions/students";

const MESSAGES: Record<string, [string, string]> = {
  reset: ["ok", "Password reset. The student can now log in with their reg no as the password and must set a new one."],
  "error:reset": ["err", "Could not reset the password. Try again."],
  "error:nologin": ["err", "This student has no login yet. Upload them again from Excel to create one."],
};

/** Resets a student's password to their reg no, after a confirmation. */
export function ResetStudentPassword({ id, regNo, ok, error }: { id: string; regNo: string; ok?: string; error?: string }) {
  const msg = ok ? MESSAGES[ok] : error ? MESSAGES[`error:${error}`] : undefined;
  return (
    <div className="card">
      <h2>Login</h2>
      {msg && <div className={`msg ${msg[0]}`} role={msg[0] === "err" ? "alert" : "status"}>{msg[1]}</div>}
      <p style={{ color: "var(--muted)", fontSize: 14, margin: 0 }}>
        Username: <strong>{regNo}</strong>. A reset sets the password back to the reg no, and the student must change it at the next login.
      </p>
      <form
        action={resetStudentPassword}
        onSubmit={(e) => { if (!confirm(`Reset the password of ${regNo} to their reg no?`)) e.preventDefault(); }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit">Reset password</button>
      </form>
    </div>
  );
}
