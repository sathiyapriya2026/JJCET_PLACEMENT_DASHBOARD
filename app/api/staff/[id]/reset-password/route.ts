import { requireRole } from "@/lib/auth";
import { ApiException, handle, ok } from "@/lib/http";
import { uuidParam } from "@/lib/validation/accounts";
import { generateTempPassword } from "@/lib/passwords";
import { setPasswordAndFlags } from "@/lib/accounts";
import { audit } from "@/lib/audit";
import type { TempPasswordResponse } from "@/lib/types";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { supabase, user } = await requireRole("admin");
    const id = uuidParam.parse((await params).id);

    const { data: target } = await supabase.from("profiles").select("id, role").eq("id", id).maybeSingle();
    if (!target || target.role !== "staff") throw new ApiException("NOT_FOUND", "Staff account not found.");

    const tempPassword = generateTempPassword();
    await setPasswordAndFlags(id, "staff", tempPassword, true);
    await audit({ actorId: user.id, action: "staff.reset_password", entity: "profile", entityId: id });

    const body: TempPasswordResponse = { temp_password: tempPassword };
    return ok(body);
  });
}
