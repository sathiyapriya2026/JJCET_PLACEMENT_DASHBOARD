import type { ApiError, ErrorCode } from "@/lib/types";

/** Error thrown by apiFetch, carrying the spec.md error shape. */
export class ApiClientError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }

  /** Field errors from `details` as { field: "first message" }. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    if (this.details && typeof this.details === "object" && !Array.isArray(this.details)) {
      for (const [key, value] of Object.entries(this.details as Record<string, unknown>)) {
        if (Array.isArray(value) && typeof value[0] === "string") out[key] = value[0];
        else if (typeof value === "string") out[key] = value;
      }
    }
    return out;
  }
}

/**
 * Calls a backend endpoint from the browser and returns the parsed body.
 * Sends the user to /login or /change-password when the API says so.
 */
export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: { ...(json === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: json === undefined ? rest.body : JSON.stringify(json),
    cache: "no-store",
  });

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Empty or non-JSON body.
  }

  if (!res.ok) {
    const err = (body as ApiError | null)?.error;
    const code = err?.code ?? "INTERNAL_ERROR";
    // Full page loads on purpose: the auth state changed, so drop all client state.
    /* eslint-disable @next/next/no-location-assign-relative-destination */
    if (code === "PASSWORD_CHANGE_REQUIRED" && window.location.pathname !== "/change-password") {
      window.location.href = "/change-password";
    } else if (code === "UNAUTHENTICATED" && !path.startsWith("/api/auth/")) {
      window.location.href = "/login";
    }
    /* eslint-enable @next/next/no-location-assign-relative-destination */
    throw new ApiClientError(code, err?.message ?? "Something went wrong. Please try again.", err?.details);
  }
  return body as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}
