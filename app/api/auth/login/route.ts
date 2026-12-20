import { createClient } from "@/lib/supabase/server";
import { ApiException, handle, ok, parseBody } from "@/lib/http";
import { loginSchema } from "@/lib/validation/auth";
import { loginEmailFor } from "@/lib/accounts";
import { clearFailedLogins, clientIp, isLoginBlocked, recordFailedLogin } from "@/lib/rate-limit";
import { loadUser } from "@/lib/auth";
import type { LoginResponse } from "@/lib/types";

export async function POST(req: Request) {
  return handle(async () => {
    const { username, password } = await parseBody(req, loginSchema);
    const key = username.toLowerCase();
    const ip = clientIp(req);

    if (await isLoginBlocked(key, ip)) {
      throw new ApiException("RATE_LIMITED", "Too many failed attempts. Try again in 15 minutes.");
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmailFor(username), password });
    if (error || !data.user) {
      await recordFailedLogin(key, ip);
      throw new ApiException("UNAUTHENTICATED", "Wrong username or password.");
    }

    const loaded = await loadUser(supabase, data.user.id);
    if (!loaded) {
      await supabase.auth.signOut();
      throw new ApiException("UNAUTHENTICATED", "Your account is not set up. Contact the placement cell.");
    }
    await clearFailedLogins(key);

    const body: LoginResponse = { user: loaded.user, must_change_password: loaded.mustChangePassword };
    return ok(body);
  });
}
