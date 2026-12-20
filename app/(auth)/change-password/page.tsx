import type { Metadata } from "next";
import { AuthCard } from "@/Components/auth/AuthCard";
import { ChangePasswordForm } from "@/Components/auth/ChangePasswordForm";

export const metadata: Metadata = { title: "Change password · JJCET Placement" };

export default function ChangePasswordPage() {
  return (
    <AuthCard title="Set your password" subtitle="Choose a new password to replace the temporary one you were given.">
      <ChangePasswordForm />
    </AuthCard>
  );
}
