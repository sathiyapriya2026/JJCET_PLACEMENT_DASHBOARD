import type { Metadata } from "next";
import { AuthCard } from "@/Components/auth/AuthCard";
import { LoginForm } from "@/Components/auth/LoginForm";

export const metadata: Metadata = { title: "Log in · JJCET Placement" };

export default function LoginPage() {
  return (
    <AuthCard title="Log in" subtitle="Placement dashboard for admin, department staff and students.">
      <LoginForm />
    </AuthCard>
  );
}
