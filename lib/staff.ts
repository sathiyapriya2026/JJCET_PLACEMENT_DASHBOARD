import "server-only";
import type { DepartmentRef, Staff } from "@/lib/types";

export const STAFF_COLUMNS = "id, full_name, email, must_change_password, created_at, department:departments(id, code, name)";

export type StaffRow = {
  id: string;
  full_name: string;
  email: string;
  must_change_password: boolean;
  created_at: string;
  department: DepartmentRef;
};

export function toStaff(row: StaffRow): Staff {
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    department: row.department,
    must_change_password: row.must_change_password,
    created_at: row.created_at,
  };
}
