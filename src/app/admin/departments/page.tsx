import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { saveDepartment, updateDepartment } from "./actions";

export default async function Departments({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string; edit?: string }> }) {
  const { error, ok, edit } = await searchParams;
  const supabase = await createClient();
  // The access check runs alongside the query; the page redirects before showing anything if it fails.
  const [, { data: depts }] = await Promise.all([requireProfile("admin"), supabase.from("departments").select("*").order("code")]);
  const editing = edit ? depts?.find((d) => d.id === edit) : undefined;
  return (
    <>
      <h1>Departments</h1>
      {ok && <div className="msg ok">Saved.</div>}
      {error && <div className="msg err">{error === "required" ? "Code and name are required." : error === "branch" ? "Branch code must be 3 digits, e.g. 104." : "Could not save. The branch code may already be used by another department."}</div>}
      {editing && (
        <div className="card">
          <h2>Edit {editing.code}</h2>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>Clearing a field removes it. Students stay linked to this department if you change its short name.</p>
          <form action={updateDepartment} key={editing.id}>
            <input type="hidden" name="id" value={editing.id} />
            <div className="grid">
              <div><label htmlFor="e_code">Short name (as in the Excel sheet)</label><input id="e_code" name="code" required defaultValue={editing.code} /></div>
              <div><label htmlFor="e_branch">Branch code</label><input id="e_branch" name="branch_code" inputMode="numeric" pattern="\d{3}" maxLength={3} defaultValue={editing.branch_code ?? ""} /></div>
              <div><label htmlFor="e_name">Name</label><input id="e_name" name="name" required defaultValue={editing.name} /></div>
              <div><label htmlFor="e_hod">HOD name</label><input id="e_hod" name="hod_name" defaultValue={editing.hod_name ?? ""} /></div>
              <div><label htmlFor="e_email">HOD email</label><input id="e_email" name="hod_email" type="email" defaultValue={editing.hod_email ?? ""} /></div>
            </div>
            <button type="submit">Save changes</button>{" "}
            <Link href="/admin/departments">Cancel</Link>
          </form>
        </div>
      )}
      <div className="card">
        <h2>Add or update a department</h2>
        <p style={{ color: "var(--muted)", fontSize: 13 }}>Using an existing code updates that department. Blank HOD fields keep the current HOD.</p>
        <form action={saveDepartment}>
          <div className="grid">
            <div><label htmlFor="code">Short name (as in the Excel sheet)</label><input id="code" name="code" required placeholder="CSE" /></div>
            <div><label htmlFor="branch_code">Branch code</label><input id="branch_code" name="branch_code" inputMode="numeric" pattern="\d{3}" maxLength={3} placeholder="104" /></div>
            <div><label htmlFor="name">Name</label><input id="name" name="name" required placeholder="Computer Science and Engineering" /></div>
            <div><label htmlFor="hod_name">HOD name</label><input id="hod_name" name="hod_name" /></div>
            <div><label htmlFor="hod_email">HOD email</label><input id="hod_email" name="hod_email" type="email" /></div>
          </div>
          <button type="submit">Save department</button>
        </form>
      </div>
      <div className="card">
        <table>
          <thead><tr><th>Short name</th><th>Branch code</th><th>Name</th><th>HOD</th><th>HOD email</th><th></th></tr></thead>
          <tbody>
            {depts?.map((d) => (
              <tr key={d.id}><td>{d.code}</td><td>{d.branch_code}</td><td>{d.name}</td><td>{d.hod_name}</td><td>{d.hod_email}</td><td><Link href={`/admin/departments?edit=${d.id}`}>Edit</Link></td></tr>
            ))}
            {!depts?.length && <tr><td colSpan={6}>No departments yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
