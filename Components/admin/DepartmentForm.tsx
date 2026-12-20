"use client";

import { useState, type FormEvent } from "react";
import { apiFetch, ApiClientError, errorMessage } from "@/Components/api/apiFetch";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";
import { Input } from "@/Components/ui/Input";
import type { ApiData, Department } from "@/lib/types";

type Props = { department?: Department; onSaved: (d: Department) => void; onCancel: () => void };

export function DepartmentForm({ department, onSaved, onCancel }: Props) {
  const [code, setCode] = useState(department?.code ?? "");
  const [branchCode, setBranchCode] = useState(department?.branch_code ?? "");
  const [name, setName] = useState(department?.name ?? "");
  const [hodName, setHodName] = useState(department?.hod_name ?? "");
  const [hodEmail, setHodEmail] = useState(department?.hod_email ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);
    setFieldErrors({});
    try {
      const json = { code, branch_code: branchCode, name, hod_name: hodName, hod_email: hodEmail };
      const res = department
        ? await apiFetch<ApiData<Department>>(`/api/departments/${department.id}`, { method: "PATCH", json })
        : await apiFetch<ApiData<Department>>("/api/departments", { method: "POST", json });
      onSaved(res.data);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setFieldErrors(err.fieldErrors());
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error && <Alert tone="error">{error}</Alert>}
      <Input label="Code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} error={fieldErrors.code} hint="Short name used in the Excel DEPARTMENT column, e.g. CSE or AI&DS." required />
      <Input label="Branch code" inputMode="numeric" maxLength={3} value={branchCode} onChange={(e) => setBranchCode(e.target.value.replace(/\D/g, ""))} error={fieldErrors.branch_code} hint="3-digit code inside the reg no, e.g. 104." />
      <Input label="Department name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErrors.name} required />
      <Input label="HOD name" value={hodName} onChange={(e) => setHodName(e.target.value)} error={fieldErrors.hod_name} />
      <Input label="HOD email" type="email" value={hodEmail} onChange={(e) => setHodEmail(e.target.value)} error={fieldErrors.hod_email} hint="Gets JD notifications and applicant lists." />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={sending}>
          {department ? "Save changes" : "Add department"}
        </Button>
      </div>
    </form>
  );
}
