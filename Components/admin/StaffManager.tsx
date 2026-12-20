"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/Components/api/apiFetch";
import { formatDate } from "@/Components/api/formatDate";
import { StaffForm } from "@/Components/admin/StaffForm";
import { TempPasswordNotice } from "@/Components/admin/TempPasswordNotice";
import { Alert } from "@/Components/ui/Alert";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { Input } from "@/Components/ui/Input";
import { Modal } from "@/Components/ui/Modal";
import { Select } from "@/Components/ui/Select";
import { Spinner } from "@/Components/ui/Spinner";
import { Table } from "@/Components/ui/Table";
import type { ApiData, ApiList, CreateStaffResponse, Department, Staff, TempPasswordResponse } from "@/lib/types";

type Reveal = { who: string; login: string; password: string };

export function StaffManager() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [total, setTotal] = useState(0);
  const [departmentId, setDepartmentId] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmReset, setConfirmReset] = useState<Staff | null>(null);
  const [resetting, setResetting] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const params = new URLSearchParams({ page_size: "200" });
    if (departmentId) params.set("department_id", departmentId);
    if (q.trim()) params.set("q", q.trim());
    try {
      const res = await apiFetch<ApiList<Staff>>(`/api/staff?${params}`);
      setStaff(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [departmentId, q]);

  useEffect(() => {
    apiFetch<ApiData<Department[]>>("/api/departments")
      .then((res) => setDepartments(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
  }, [load]);

  function created(r: CreateStaffResponse) {
    setCreating(false);
    setReveal({ who: r.staff.name, login: r.staff.email, password: r.temp_password });
    void load();
  }

  async function resetPassword(s: Staff) {
    setResetting(true);
    try {
      const res = await apiFetch<ApiData<TempPasswordResponse>>(`/api/staff/${s.id}/reset-password`, { method: "POST" });
      setConfirmReset(null);
      setReveal({ who: s.name, login: s.email, password: res.data.temp_password });
      void load();
    } catch (err) {
      setConfirmReset(null);
      setError(errorMessage(err));
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={staff ? `Staff accounts (${total})` : "Staff accounts"}
        actions={
          <Button onClick={() => setCreating(true)} disabled={departments.length === 0}>
            Add staff
          </Button>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Select
            label="Department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            placeholder="All departments"
            options={departments.map((d) => ({ value: d.id, label: d.code }))}
          />
          <Input label="Search" type="search" placeholder="Name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        {error ? (
          <Alert tone="error">{error}</Alert>
        ) : staff === null ? (
          <Spinner label="Loading staff" />
        ) : staff.length === 0 ? (
          <p className="py-6 text-sm text-slate-600">
            {departments.length === 0 ? "Add a department first, then create staff accounts." : "No staff accounts match. Add one with the button above."}
          </p>
        ) : (
          <Table caption="Staff accounts">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Status</th>
                <th>Created</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium">{s.name}</td>
                  <td className="break-all">{s.email}</td>
                  <td>{s.department.code}</td>
                  <td>
                    {s.must_change_password ? <Badge tone="amber">Waiting for first login</Badge> : <Badge tone="green">Active</Badge>}
                  </td>
                  <td className="whitespace-nowrap">{formatDate(s.created_at)}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => setConfirmReset(s)} aria-label={`Reset password for ${s.name}`}>
                      Reset password
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={creating} title="Add staff account" onClose={() => setCreating(false)}>
        <StaffForm departments={departments} onCreated={created} onCancel={() => setCreating(false)} />
      </Modal>

      <Modal open={confirmReset !== null} title="Reset password" onClose={() => setConfirmReset(null)}>
        {confirmReset && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-slate-700">
              Give <strong>{confirmReset.name}</strong> a new temporary password? Their current password stops working.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmReset(null)}>Cancel</Button>
              <Button variant="danger" loading={resetting} onClick={() => resetPassword(confirmReset)}>Reset password</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={reveal !== null} title="Temporary password" onClose={() => setReveal(null)}>
        {reveal && <TempPasswordNotice {...reveal} onDone={() => setReveal(null)} />}
      </Modal>
    </div>
  );
}
