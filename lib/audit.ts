import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

type AuditInput = {
  actorId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
};

/**
 * Writes one audit_log row. Uses the service role so a failed write can never
 * be blocked by policies; the actor id always comes from the verified session.
 * Never put passwords or full student records in details: ids only.
 */
export async function audit({ actorId, action, entity, entityId = null, details = {} }: AuditInput) {
  const { error } = await createAdminClient()
    .from("audit_log")
    .insert({ actor_id: actorId, action, entity, entity_id: entityId, details });
  if (error) console.error("audit_log insert failed:", error.code);
}
