import "server-only";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import type { ErrorCode } from "@/lib/types";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  FILE_INVALID: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  PASSWORD_CHANGE_REQUIRED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DEADLINE_PASSED: 410,
  NOT_ELIGIBLE: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

/** Throw this from anywhere in a handler; `handle` turns it into the spec error shape. */
export class ApiException extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function list<T>(data: T[], page: number, pageSize: number, total: number) {
  return NextResponse.json({ data, page, page_size: pageSize, total });
}

export function fail(code: ErrorCode, message: string, details?: unknown) {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status: STATUS[code] },
  );
}

/** Wraps a handler body: maps ApiException and zod errors, hides unexpected ones. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    // Let Next.js handle its own control-flow errors (prerender bailout, redirect, notFound).
    unstable_rethrow(err);
    if (err instanceof ApiException) return fail(err.code, err.message, err.details);
    if (err instanceof z.ZodError) {
      return fail("VALIDATION_ERROR", "Some fields are invalid.", z.flattenError(err).fieldErrors);
    }
    console.error("Unhandled API error:", err instanceof Error ? err.message : "unknown");
    return fail("INTERNAL_ERROR", "Something went wrong. Please try again.");
  }
}

/** Parses a JSON body with a zod schema. Bad JSON becomes VALIDATION_ERROR. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiException("VALIDATION_ERROR", "Request body must be valid JSON.");
  }
  return schema.parse(body);
}

/** Maps a Postgres unique violation to CONFLICT; rethrows anything else. */
export function throwDbError(error: { code?: string; message: string } | null, conflictMessage = "Already exists.") {
  if (!error) return;
  if (error.code === "23505") throw new ApiException("CONFLICT", conflictMessage);
  if (error.code === "PGRST116") throw new ApiException("NOT_FOUND", "Not found.");
  throw new Error(`Database error ${error.code ?? ""}`);
}
