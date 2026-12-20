// Shared request and response types (see spec.md). Types only: the frontend may
// import from this file, so it must never contain runtime code.

export type Role = "admin" | "staff" | "student";

export type DepartmentRef = { id: string; code: string; name: string };

export type User = {
  id: string;
  role: Role;
  name: string;
  email: string;
  department: DepartmentRef | null;
  student_id: string | null;
};

export type Department = DepartmentRef & {
  branch_code: string | null;
  hod_name: string | null;
  hod_email: string | null;
  created_at: string;
  updated_at: string;
};

export type Staff = {
  id: string;
  name: string;
  email: string;
  department: DepartmentRef;
  must_change_password: boolean;
  created_at: string;
};

export type LoginRequest = { username: string; password: string };
export type LoginResponse = { user: User; must_change_password: boolean };
export type ChangePasswordRequest = { current_password: string; new_password: string };
export type DepartmentInput = { code: string; branch_code?: string | null; name: string; hod_name?: string | null; hod_email?: string | null };
export type StaffInput = { name: string; email: string; department_id: string };
export type CreateStaffResponse = { staff: Staff; temp_password: string };
export type TempPasswordResponse = { temp_password: string };

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "FILE_INVALID"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "PASSWORD_CHANGE_REQUIRED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DEADLINE_PASSED"
  | "NOT_ELIGIBLE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export type ApiError = { error: { code: ErrorCode; message: string; details?: unknown } };
export type ApiData<T> = { data: T };
export type ApiList<T> = { data: T[]; page: number; page_size: number; total: number };
