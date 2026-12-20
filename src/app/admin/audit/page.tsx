import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function Audit() {
  await requireProfile("admin");
  const supabase = await createClient();
  const { data: rows } = await supabase.from("audit_log").select("*").order("id", { ascending: false }).limit(200);
  const actorIds = [...new Set(rows?.map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, role").in("id", actorIds) : { data: [] };
  const who = new Map(actors?.map((a) => [a.id, `${a.full_name} (${a.role})`]));
  return (
    <>
      <h1>Audit log</h1>
      <p style={{ color: "var(--muted)" }}>The latest 200 actions.</p>
      <div className="card">
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: "nowrap" }}>{new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td>{r.actor_id ? who.get(r.actor_id) ?? r.actor_id.slice(0, 8) : "system"}</td>
                <td>{r.action}</td>
                <td style={{ fontSize: 12 }}>{r.details ? JSON.stringify(r.details) : ""}</td>
              </tr>
            ))}
            {!rows?.length && <tr><td colSpan={4}>Nothing logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
