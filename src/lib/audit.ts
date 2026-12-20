import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type Entry = { actor_id: string; action: string; entity?: string; entity_id?: string; details?: Record<string, unknown> };

/** Writes an audit row. Failures are logged server-side and returned, never swallowed. */
export async function logAudit(entry: Entry): Promise<boolean> {
  const { error } = await createAdminClient().from("audit_log").insert(entry);
  if (error) console.error("[audit] insert failed:", entry.action, error.message);
  return !error;
}
