"use server";
import { revalidatePath } from "next/cache";
import { requireAnyRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { EDITABLE_FIELDS } from "@/lib/students";

export async function decideEditRequest(formData: FormData) {
  const me = await requireAnyRole(["admin", "staff"]);
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id || !["approve", "reject"].includes(decision)) return;
  if (decision === "reject" && !reason) return; // a reason is required when rejecting

  const db = createAdminClient();
  const { data: req } = await db.from("edit_requests").select("*").eq("id", id).single();
  if (!req || req.status !== "pending") return;
  const { data: st } = await db.from("students").select("id, department_id").eq("id", req.student_id).single();
  if (!st || (me.role === "staff" && st.department_id !== me.department_id)) return;

  if (decision === "approve") {
    const parsed = EDITABLE_FIELDS[req.field]?.parse(req.new_value);
    if (!parsed?.ok) { console.error("[request] stored value no longer valid", id); return; }
    const { error } = await db.from("students").update({ [req.field]: parsed.value, updated_at: new Date().toISOString() }).eq("id", st.id);
    if (error) { console.error("[request] apply failed", error.message); return; }
    if (req.field === "name") {
      const { data: s2 } = await db.from("students").select("user_id").eq("id", st.id).single();
      if (s2?.user_id) await db.from("profiles").update({ full_name: String(parsed.value) }).eq("id", s2.user_id);
    }
  }
  const { error } = await db.from("edit_requests").update({
    status: decision === "approve" ? "approved" : "rejected",
    decided_by: me.id, decided_at: new Date().toISOString(), reject_reason: decision === "reject" ? reason : null,
  }).eq("id", id).eq("status", "pending");
  if (error) { console.error("[request] decide failed", error.message); return; }
  await logAudit({ actor_id: me.id, action: decision === "approve" ? "edit_approved" : "edit_rejected", entity: "edit_request", entity_id: id, details: { field: req.field, reason: reason || undefined } });
  revalidatePath("/staff/requests"); revalidatePath("/admin/requests");
}
