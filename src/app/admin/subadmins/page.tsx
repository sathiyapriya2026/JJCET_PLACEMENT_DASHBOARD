import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ConfirmForm } from "@/components/ConfirmForm";
import { createSubAdmin, removeSubAdmin, resetSubAdminPassword } from "./actions";

const errors: Record<string, string> = {
  invalid: "All fields are required and the password needs 8+ characters.",
  exists: "That email already has an account.",
  failed: "Something went wrong. Try again.",
  audit: "Done, but the audit log entry could not be written. Check the server logs.",
  sessions: "Password changed, but old sessions could not be ended. Run migration 0003 in Supabase.",
  migration: "Run migration 0006_sub_admins.sql in the Supabase SQL Editor first, then try again.",
};

export default async function SubAdmins({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireSuperAdmin();
  const { error, ok } = await searchParams;
  const supabase = await createClient();
  const { data: subs, error: listErr } = await supabase
    .from("profiles").select("id, full_name, must_change_password, created_at").eq("role", "admin").eq("is_super", false).order("full_name");
  const admin = createAdminClient();
  const emailOf = new Map<string, string | undefined>(
    await Promise.all((subs ?? []).map(async (s) => [s.id, (await admin.auth.admin.getUserById(s.id)).data.user?.email] as [string, string | undefined])),
  );

  return (
    <>
      <h1>Sub admins</h1>
      <p style={{ color: "var(--muted)", marginTop: -8, maxWidth: "70ch" }}>
        Sub admins can do everything an admin can, except add or remove sub admins and view the audit log.
      </p>
      {ok && <div className="msg ok">Done.</div>}
      {(error || listErr) && <div className="msg err">{errors[error ?? (listErr ? "migration" : "failed")] ?? errors.failed}</div>}
      <div className="card">
        <h2>Add a sub admin</h2>
        <form action={createSubAdmin}>
          <div className="grid">
            <div><label htmlFor="full_name">Name</label><input id="full_name" name="full_name" required /></div>
            <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
            <div><label htmlFor="password">Temporary password</label><input id="password" name="password" minLength={8} required /></div>
          </div>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>They sign in with this email and password and must choose a new password straight away.</p>
          <button type="submit">Add sub admin</button>
        </form>
      </div>
      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {subs?.map((s) => (
              <tr key={s.id}>
                <td>{s.full_name}</td>
                <td>{emailOf.get(s.id)}</td>
                <td><span className={`pill ${s.must_change_password ? "pending" : "active"}`}>{s.must_change_password ? "Password not changed yet" : "Active"}</span></td>
                <td>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <ConfirmForm action={resetSubAdminPassword} message={`Reset the password of ${s.full_name} to the default?`}>
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" style={{ margin: 0 }}>Reset to default</button>
                    </ConfirmForm>
                    <ConfirmForm action={removeSubAdmin} message={`Remove ${s.full_name}? They will no longer be able to sign in. This cannot be undone.`}>
                      <input type="hidden" name="id" value={s.id} />
                      <button type="submit" style={{ margin: 0, background: "var(--err)" }}>Remove</button>
                    </ConfirmForm>
                  </div>
                </td>
              </tr>
            ))}
            {!subs?.length && <tr><td colSpan={4}>No sub admins yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
