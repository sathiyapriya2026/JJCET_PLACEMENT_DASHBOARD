"use client";

import { useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/Components/api/apiFetch";
import { DepartmentForm } from "@/Components/admin/DepartmentForm";
import { Alert } from "@/Components/ui/Alert";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { Modal } from "@/Components/ui/Modal";
import { Spinner } from "@/Components/ui/Spinner";
import { Table } from "@/Components/ui/Table";
import type { ApiData, Department } from "@/lib/types";

export function DepartmentsManager() {
  const [departments, setDepartments] = useState<Department[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Department | "new" | null>(null);

  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiFetch<ApiData<Department[]>>("/api/departments")
      .then((res) => {
        if (cancelled) return;
        setDepartments(res.data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  function saved(d: Department) {
    setNotice(editing === "new" ? `Department ${d.code} added.` : `Department ${d.code} updated.`);
    setEditing(null);
    setVersion((v) => v + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      {notice && <Alert tone="success">{notice}</Alert>}
      <Card
        title="Departments"
        actions={<Button onClick={() => { setNotice(null); setEditing("new"); }}>Add department</Button>}
      >
        {error ? (
          <Alert tone="error">{error}</Alert>
        ) : departments === null ? (
          <Spinner label="Loading departments" />
        ) : departments.length === 0 ? (
          <p className="py-6 text-sm text-slate-600">No departments yet. Add the first one.</p>
        ) : (
          <Table caption="Departments">
            <thead>
              <tr>
                <th>Short name</th>
                <th>Branch code</th>
                <th>Name</th>
                <th>HOD</th>
                <th>HOD email</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {departments.map((d) => (
                <tr key={d.id}>
                  <td className="font-medium">{d.code}</td>
                  <td>{d.branch_code || <span className="text-slate-400">Not set</span>}</td>
                  <td>{d.name}</td>
                  <td>{d.hod_name || <span className="text-slate-400">Not set</span>}</td>
                  <td>{d.hod_email || <span className="text-slate-400">Not set</span>}</td>
                  <td className="text-right">
                    <Button variant="ghost" onClick={() => { setNotice(null); setEditing(d); }} aria-label={`Edit ${d.code}`}>
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={editing !== null} title={editing === "new" ? "Add department" : "Edit department"} onClose={() => setEditing(null)}>
        <DepartmentForm
          department={editing && editing !== "new" ? editing : undefined}
          onSaved={saved}
          onCancel={() => setEditing(null)}
        />
      </Modal>
    </div>
  );
}
