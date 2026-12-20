import type { Role } from "@/lib/types";

export function homeFor(role: Role): string {
  return role === "admin" ? "/admin" : role === "staff" ? "/staff" : "/student";
}
