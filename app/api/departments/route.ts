import { requireRole } from "@/lib/auth";
import { handle, ok, parseBody, throwDbError } from "@/lib/http";
import { departmentSchema } from "@/lib/validation/accounts";
import { audit } from "@/lib/audit";
import type { Department } from "@/lib/types";

const COLUMNS = "id, code, branch_code, name, hod_name, hod_email, created_at, updated_at";

export async function GET() {
  return handle(async () => {
    const { supabase } = await requireRole("admin", "staff");
    const { data, error } = await supabase.from("departments").select(COLUMNS).order("code");
    throwDbError(error);
    return ok((data ?? []) as Department[]);
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase, user } = await requireRole("admin");
    const input = await parseBody(req, departmentSchema);
    const { data, error } = await supabase.from("departments").insert(input).select(COLUMNS).single();
    throwDbError(error, `Department code ${input.code} already exists.`);
    const department = data as Department;
    await audit({ actorId: user.id, action: "department.create", entity: "department", entityId: department.id, details: { code: department.code } });
    return ok(department, 201);
  });
}
