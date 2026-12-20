"use client";

import { useState, type FormEvent } from "react";
import { apiFetch, ApiClientError, errorMessage } from "@/Components/api/apiFetch";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";
import { Input } from "@/Components/ui/Input";
import { Select } from "@/Components/ui/Select";
import type { ApiData, CreateStaffResponse, Department } from "@/lib/types";

type Props = { departments: Department[]; onCreated: (r: CreateStaffResponse) => void; onCancel: () => void };

export function StaffForm({ departments, onCreated, onCancel }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    setFieldErrors({});
    try {
      const res = await apiFetch<ApiData<CreateStaffResponse>>("/api/staff", {
        method: "POST",
        json: { name, email, department_id: departmentId },
      });
      onCreated(res.data);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setFieldErrors(err.fieldErrors());
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error && <Alert tone="error">{error}</Alert>}
      <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors.name} required />
      <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} hint="Used to log in." required />
      <Select
        label="Department"
        value={departmentId}
        onChange={(e) => setDepartmentId(e.target.value)}
        error={fieldErrors.department_id}
        placeholder="Choose a department"
        options={departments.map((d) => ({ value: d.id, label: `${d.code}: ${d.name}` }))}
        required
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={sending}>
          Create account
        </Button>
      </div>
    </form>
  );
}
