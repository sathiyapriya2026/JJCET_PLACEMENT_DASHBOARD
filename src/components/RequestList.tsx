import { createClient } from "@/lib/supabase/server";
import { decideEditRequest } from "@/actions/requests";
import { EDITABLE_FIELDS } from "@/lib/students";

export default async function RequestList() {
  const supabase = await createClient(); // RLS: staff see only their department
  const { data: reqs } = await supabase.from("edit_requests").select("*").eq("status", "pending").order("created_at");
  const ids = [...new Set(reqs?.map((r) => r.student_id))];
  const { data: students } = ids.length ? await supabase.from("students").select("id, reg_no, name").in("id", ids) : { data: [] };
  const who = new Map(students?.map((s) => [s.id, s]));
  return (
    <div className="card">
      <h2>Pending edit requests ({reqs?.length ?? 0})</h2>
      <table>
        <thead><tr><th>Student</th><th>Field</th><th>Old → New</th><th>Note</th><th>Decision</th></tr></thead>
        <tbody>
          {reqs?.map((r) => (
            <tr key={r.id}>
              <td>{who.get(r.student_id)?.reg_no}<br />{who.get(r.student_id)?.name}</td>
              <td>{EDITABLE_FIELDS[r.field]?.label ?? r.field}</td>
              <td>{r.old_value ?? "-"} → <strong>{r.new_value}</strong></td>
              <td>{r.note}</td>
              <td>
                <form action={decideEditRequest} style={{ display: "grid", gap: 4 }}>
                  <input type="hidden" name="id" value={r.id} />
                  <input name="reason" placeholder="Reason (required to reject)" />
                  <div style={{ display: "flex", gap: 6 }}>
                    <button name="decision" value="approve" type="submit" style={{ margin: 0 }}>Approve</button>
                    <button name="decision" value="reject" type="submit" style={{ margin: 0, background: "var(--err)" }}>Reject</button>
                  </div>
                </form>
              </td>
            </tr>
          ))}
          {!reqs?.length && <tr><td colSpan={5}>No pending requests.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
