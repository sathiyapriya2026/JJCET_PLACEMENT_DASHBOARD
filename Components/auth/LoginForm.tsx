"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiClientError, errorMessage } from "@/Components/api/apiFetch";
import { homeFor } from "@/Components/auth/homeFor";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";
import { Input } from "@/Components/ui/Input";
import type { ApiData, LoginResponse } from "@/lib/types";

export function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await apiFetch<ApiData<LoginResponse>>("/api/auth/login", {
        method: "POST",
        json: { username, password },
      });
      router.replace(res.data.must_change_password ? "/change-password" : homeFor(res.data.user.role));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setFieldErrors(err.fieldErrors());
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error && <Alert tone="error">{error}</Alert>}
      <Input
        label="Reg no or email"
        name="username"
        autoComplete="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        error={fieldErrors.username}
        hint="Students: your register number. Staff and admin: your email."
        required
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        required
      />
      <Button type="submit" loading={sending}>
        {sending ? "Logging in…" : "Log in"}
      </Button>
      <p className="text-xs text-slate-500">Forgot your password? Ask your department staff or the placement admin to reset it.</p>
    </form>
  );
}
