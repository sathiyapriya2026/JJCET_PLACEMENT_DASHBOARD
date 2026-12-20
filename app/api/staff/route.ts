import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { ApiException, handle, list, ok, parseBody, throwDbError } from "@/lib/http";
import { staffSchema } from "@/lib/validation/accounts";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTempPassword } from "@/lib/passwords";
import { audit } from "@/lib/audit";
import { STAFF_COLUMNS, toStaff, type StaffRow } from "@/lib/staff";
import type { CreateStaffResponse } from "@/lib/types";

const listQuery = z.object({
  department_id: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(200).default(50),
});

export async function GET(req: Request) {
  return handle(async () => {
    const { supabase } = await requireRole("admin");
    const params = Object.fromEntries(new URL(req.url).searchParams);
    const { department_id, q, page, page_size } = listQuery.parse(params);

    let query = supabase
      .from("profiles")
      .select(STAFF_COLUMNS, { count: "exact" })
      .eq("role", "staff")
      .order("full_name")
      .range((page - 1) * page_size, page * page_size - 1);
    if (department_id) query = query.eq("department_id", department_id);
    if (q) {
      const term = q.replace(/[%,()]/g, " ");
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
    }

    const { data, error, count } = await query.returns<StaffRow[]>();
    throwDbError(error);
    return list((data ?? []).map(toStaff), page, page_size, count ?? 0);
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase, user } = await requireRole("admin");
    const input = await parseBody(req, staffSchema);

    const { data: dept } = await supabase.from("departments").select("id").eq("id", input.department_id).maybeSingle();
    if (!dept) throw new ApiException("VALIDATION_ERROR", "Choose a valid department.", { department_id: ["Department not found."] });

    const db = createAdminClient();
    const tempPassword = generateTempPassword();
    const { data: created, error: authError } = await db.auth.admin.createUser({
      email: input.email,
      password: tempPassword,
      email_confirm: true,
      app_metadata: { role: "staff", must_change_password: true },
      user_metadata: { full_name: input.name },
    });
    if (authError || !created.user) {
      if (authError?.code === "email_exists" || authError?.status === 422) {
        throw new ApiException("CONFLICT", "An account with this email already exists.");
      }
      throw new Error("Could not create the auth user.");
    }

    const { data: row, error: profileError } = await db
      .from("profiles")
      .insert({
        id: created.user.id,
        role: "staff",
        department_id: input.department_id,
        full_name: input.name,
        email: input.email,
        must_change_password: true,
      })
      .select(STAFF_COLUMNS)
      .single<StaffRow>();
    if (profileError || !row) {
      await db.auth.admin.deleteUser(created.user.id);
      throwDbError(profileError, "An account with this email already exists.");
      throw new Error("Could not create the profile.");
    }

    await audit({
      actorId: user.id,
      action: "staff.create",
      entity: "profile",
      entityId: row.id,
      details: { department_id: input.department_id },
    });
    const body: CreateStaffResponse = { staff: toStaff(row), temp_password: tempPassword };
    return ok(body, 201);
  });
}
