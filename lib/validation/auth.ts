import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your reg no or email.").max(120),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password.").max(128),
    new_password: z.string().min(8, "Use at least 8 characters.").max(128),
  })
  .refine((v) => v.current_password !== v.new_password, {
    path: ["new_password"],
    message: "Choose a password different from the current one.",
  });
