"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiClientError, errorMessage } from "@/Components/api/apiFetch";
import { homeFor } from "@/Components/auth/homeFor";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";
import { Input } from "@/Components/ui/Input";
import type { ApiData, User } from "@/lib/types";

export function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    if (next.length < 8) return setFieldErrors({ new_password: "Use at least 8 characters." });
    if (next !== confirm) return setFieldErrors({ confirm: "The two new passwords do not match." });

    setSending(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        json: { current_password: current, new_password: next },
      });
      const me = await apiFetch<ApiData<User>>("/api/me");
      router.replace(homeFor(me.data.role));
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
        label="Current (temporary) password"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        error={fieldErrors.current_password}
        required
      />
      <Input
        label="New password"
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        error={fieldErrors.new_password}
        hint="At least 8 characters."
        required
      />
      <Input
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={fieldErrors.confirm}
        required
      />
      <Button type="submit" loading={sending}>
        {sending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
