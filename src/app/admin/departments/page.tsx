import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveDepartment } from "./actions";

export default async function Departments({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  await requireProfile("admin");
  const { error, ok } = await searchParams;
  const supabase = await createClient();
  const { data: depts } = await supabase.from("departments").select("*").order("code");
  return (
    <>
      <h1>Departments</h1>
      {ok && <div className="msg ok">Saved.</div>}
      {error && <div className="msg err">{error === "required" ? "Code and name are required." : error === "branch" ? "Branch code must be 3 digits, e.g. 104." : "Could not save. The branch code may already be used by another department."}</div>}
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
          <thead><tr><th>Short name</th><th>Branch code</th><th>Name</th><th>HOD</th><th>HOD email</th></tr></thead>
          <tbody>
            {depts?.map((d) => (
              <tr key={d.id}><td>{d.code}</td><td>{d.branch_code}</td><td>{d.name}</td><td>{d.hod_name}</td><td>{d.hod_email}</td></tr>
            ))}
            {!depts?.length && <tr><td colSpan={5}>No departments yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
