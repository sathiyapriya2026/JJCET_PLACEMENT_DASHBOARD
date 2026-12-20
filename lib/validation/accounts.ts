import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .max(120)
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const departmentSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9&-]{2,12}$/, "Use 2 to 12 capital letters, digits, & or -, e.g. CSE or AI&DS."),
  branch_code: z
    .union([z.literal(""), z.string().trim().regex(/^[0-9]{3}$/, "Use the 3-digit branch code, e.g. 104.")])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  name: z.string().trim().min(2, "Enter the department name.").max(120),
  hod_name: optionalText,
  hod_email: z
    .union([z.literal(""), z.email("Enter a valid email.")])
    .transform((v) => (v === "" ? null : v.toLowerCase()))
    .nullable()
    .optional(),
});

export const departmentPatchSchema = departmentSchema.partial().refine((v) => Object.keys(v).length > 0, {
  message: "Send at least one field to change.",
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, "Enter the staff member's name.").max(120),
  email: z.email("Enter a valid email.").transform((v) => v.toLowerCase()),
  department_id: z.uuid("Choose a department."),
});

export const uuidParam = z.uuid("Invalid id.");
