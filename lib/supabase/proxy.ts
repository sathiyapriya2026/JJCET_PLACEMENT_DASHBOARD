import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type Role = "admin" | "staff" | "student";

const HOME: Record<Role, string> = { admin: "/admin", staff: "/staff", student: "/student" };

/**
 * Runs in the root proxy on every page and API request.
 * 1. Refreshes the Supabase session cookie.
 * 2. Makes optimistic redirects for pages, using the role and
 *    must_change_password flags kept in the user's app_metadata.
 * Real authorization still happens in every route handler (lib/auth.ts).
 */
export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Do not run code between createServerClient and getClaims.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const path = request.nextUrl.pathname;

  if (path.startsWith("/api")) return response;

  const meta = (claims?.app_metadata ?? {}) as { role?: Role; must_change_password?: boolean };
  const role = meta.role;

  const redirect = (to: string) => {
    const target = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => target.cookies.set(c));
    return target;
  };

  const isPublic = path === "/login";
  if (!claims || !role) {
    return isPublic ? response : redirect("/login");
  }

  if (meta.must_change_password && path !== "/change-password") return redirect("/change-password");
  if (path === "/" || path === "/login") return redirect(HOME[role]);

  for (const r of Object.keys(HOME) as Role[]) {
    if (r !== role && (path === HOME[r] || path.startsWith(`${HOME[r]}/`))) return redirect(HOME[role]);
  }
  return response;
}
