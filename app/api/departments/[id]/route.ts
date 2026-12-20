import { requireRole } from "@/lib/auth";
import { ApiException, handle, ok, parseBody, throwDbError } from "@/lib/http";
import { departmentPatchSchema, uuidParam } from "@/lib/validation/accounts";
import { audit } from "@/lib/audit";
import type { Department } from "@/lib/types";

const COLUMNS = "id, code, branch_code, name, hod_name, hod_email, created_at, updated_at";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { supabase, user } = await requireRole("admin");
    const id = uuidParam.parse((await params).id);
    const input = await parseBody(req, departmentPatchSchema);
    const { data, error } = await supabase.from("departments").update(input).eq("id", id).select(COLUMNS).maybeSingle();
    throwDbError(error, "That department code is already used.");
    if (!data) throw new ApiException("NOT_FOUND", "Department not found.");
    await audit({ actorId: user.id, action: "department.update", entity: "department", entityId: id, details: { fields: Object.keys(input) } });
    return ok(data as Department);
  });
}
