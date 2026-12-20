import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth";
import { ApiException, handle, ok, parseBody } from "@/lib/http";
import { changePasswordSchema } from "@/lib/validation/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { audit } from "@/lib/audit";

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase, user } = await requireUser({ allowPasswordChange: true });
    const { current_password, new_password } = await parseBody(req, changePasswordSchema);

    const { data: claimsData } = await supabase.auth.getClaims();
    const authEmail = claimsData?.claims?.email;
    if (!authEmail) throw new ApiException("UNAUTHENTICATED", "Please log in again.");

    // Check the current password without touching the session cookie.
    const verifier = createStatelessClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: verifyError } = await verifier.auth.signInWithPassword({ email: authEmail, password: current_password });
    if (verifyError) {
      throw new ApiException("VALIDATION_ERROR", "Current password is wrong.", {
        current_password: ["Current password is wrong."],
      });
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: new_password });
    if (updateError) {
      throw new ApiException("VALIDATION_ERROR", updateError.message, { new_password: [updateError.message] });
    }

    const db = createAdminClient();
    await db.auth.admin.updateUserById(user.id, { app_metadata: { role: user.role, must_change_password: false } });
    await db.from("profiles").update({ must_change_password: false }).eq("id", user.id);
    // Get a fresh token so the proxy sees must_change_password = false.
    await supabase.auth.refreshSession();

    await audit({ actorId: user.id, action: "password.change", entity: "profile", entityId: user.id });
    return ok({ ok: true });
  });
}
