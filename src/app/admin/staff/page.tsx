import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStaff, resetStaffPassword } from "./actions";

const errors: Record<string, string> = {
  invalid: "All fields are required and the password needs 8+ characters.",
  exists: "That email already has an account.",
  failed: "Something went wrong. Try again.",
};

export default async function Staff({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const supabase = await createClient();
  const [{ data: depts }, { data: staff }] = await Promise.all([
    supabase.from("departments").select("id, code").order("code"),
    supabase.from("profiles").select("id, full_name, department_id, must_change_password").eq("role", "staff").order("full_name"),
  ]);
  // Emails live in auth.users, so read them with the service role.
  const { data: users } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
  const emailOf = new Map(users?.users.map((u) => [u.id, u.email]));
  const codeOf = new Map(depts?.map((d) => [d.id, d.code]));

  return (
    <>
      <h1>Department staff</h1>
      {ok && <div className="msg ok">Done.</div>}
      {error && <div className="msg err">{errors[error] ?? errors.failed}</div>}
      <div className="card">
        <h2>Create staff account</h2>
        <form action={createStaff}>
          <div className="grid">
            <div><label htmlFor="full_name">Name</label><input id="full_name" name="full_name" required /></div>
            <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
            <div>
              <label htmlFor="department_id">Department</label>
              <select id="department_id" name="department_id" required>
                <option value="">Select</option>
                {depts?.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
              </select>
            </div>
            <div><label htmlFor="password">Temporary password</label><input id="password" name="password" minLength={8} required /></div>
          </div>
          <button type="submit">Create</button>
        </form>
      </div>
      <div className="card">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Dept</th><th>Reset password</th></tr></thead>
          <tbody>
            {staff?.map((s) => (
              <tr key={s.id}>
                <td>{s.full_name}</td>
                <td>{emailOf.get(s.id)}</td>
                <td>{codeOf.get(s.department_id)}</td>
                <td>
                  <form action={resetStaffPassword} style={{ display: "flex", gap: 6 }}>
                    <input type="hidden" name="id" value={s.id} />
                    <input name="password" minLength={8} required placeholder="New temp password" />
                    <button type="submit" style={{ margin: 0 }}>Reset</button>
                  </form>
                </td>
              </tr>
            ))}
            {!staff?.length && <tr><td colSpan={4}>No staff yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
