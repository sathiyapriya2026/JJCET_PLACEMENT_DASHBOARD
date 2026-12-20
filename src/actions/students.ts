"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAnyRole, type Profile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { EDITABLE_FIELDS, validateStudentRow, type Dept, type RawRow, type StudentRecord } from "@/lib/students";

export type RowResult = {
  n: number; reg_no: string; errors: string[]; isNew?: boolean; changes?: string[];
};
export type ImportResult = { created: number; updated: number; failed: { n: number; reg_no: string; reason: string }[] };

const MAX_CHUNK = 250;
const studentEmail = (reg: string) => `${reg.toLowerCase()}@students.local`;

async function loadDepts(me: Profile): Promise<Dept[]> {
  const q = createAdminClient().from("departments").select("id, code, name, branch_code");
  const { data } = me.role === "staff" ? await q.eq("id", me.department_id!) : await q;
  return data ?? [];
}

function checkInput(rows: RawRow[], batch: number) {
  if (!Array.isArray(rows) || rows.length > MAX_CHUNK) throw new Error("Too many rows in one request");
  if (!Number.isInteger(batch) || batch < 2000 || batch > 2100) throw new Error("Choose a valid batch (passing-out year)");
}

/** Row-by-row validation plus a dry run: is each row new, or which fields would change? Writes nothing. */
export async function validateStudentChunk(rows: RawRow[], batch: number): Promise<RowResult[]> {
  const me = await requireAnyRole(["admin", "staff"]);
  checkInput(rows, batch);
  const depts = await loadDepts(me);
  const db = createAdminClient();

  const parsed = rows.map((r) => ({ r, v: validateStudentRow(r, depts, batch) }));
  const regs = parsed.flatMap((p) => (p.v.value ? [p.v.value.reg_no] : []));
  const { data: existing } = regs.length
    ? await db.from("students").select("*").in("reg_no", regs)
    : { data: [] as Record<string, unknown>[] };
  const byReg = new Map((existing ?? []).map((s) => [s.reg_no as string, s]));
  const seen = new Set<string>();

  return parsed.map(({ r, v }) => {
    const reg_no = String(r.cells.reg_no ?? "").trim().toUpperCase();
    const errors = [...v.errors];
    if (v.value) {
      if (seen.has(v.value.reg_no)) errors.push("Duplicate REG.NO. in this file");
      seen.add(v.value.reg_no);
      const old = byReg.get(v.value.reg_no);
      if (old && old.department_id !== v.value.department_id) errors.push("REG.NO. already exists in another department");
      if (errors.length) return { n: r.n, reg_no, errors };
      if (!old) return { n: r.n, reg_no, errors, isNew: true };
      const changes = [...Object.keys(EDITABLE_FIELDS), "batch_year"].filter(
        (f) => String(old[f] ?? "") !== String((v.value as unknown as Record<string, unknown>)[f] ?? ""),
      );
      return { n: r.n, reg_no, errors, isNew: false, changes };
    }
    return { n: r.n, reg_no, errors };
  });
}

async function importOne(db: ReturnType<typeof createAdminClient>, s: StudentRecord) {
  const { data: old } = await db.from("students").select("id, department_id, user_id").eq("reg_no", s.reg_no).maybeSingle();
  if (old) {
    const { error } = await db.from("students").update({ ...s, updated_at: new Date().toISOString() }).eq("id", old.id);
    if (error) throw new Error(error.message);
    if (old.user_id) {
      await db.from("profiles").update({ full_name: s.name }).eq("id", old.user_id);
      return "updated" as const;
    }
  }
  // New student (or one without a login): create the login. Username = reg no, starting password = reg no.
  const { data: u, error: uErr } = await db.auth.admin.createUser({
    email: studentEmail(s.reg_no), password: s.reg_no, email_confirm: true,
  });
  if (uErr || !u.user) throw new Error(uErr?.message ?? "Could not create login");
  const { error: pErr } = await db.from("profiles").insert({
    id: u.user.id, role: "student", department_id: s.department_id, full_name: s.name, must_change_password: true,
  });
  if (pErr) { await db.auth.admin.deleteUser(u.user.id); throw new Error(pErr.message); }
  const { error: sErr } = old
    ? await db.from("students").update({ user_id: u.user.id }).eq("id", old.id)
    : await db.from("students").insert({ ...s, user_id: u.user.id });
  if (sErr) { await db.auth.admin.deleteUser(u.user.id); throw new Error(sErr.message); }
  return old ? ("updated" as const) : ("created" as const);
}

/** The real import. Re-validates everything on the server; the browser is never trusted. */
export async function importStudentChunk(rows: RawRow[], batch: number): Promise<ImportResult> {
  const me = await requireAnyRole(["admin", "staff"]);
  checkInput(rows, batch);
  if (rows.length > 30) throw new Error("Import at most 30 rows per request");
  const depts = await loadDepts(me);
  const db = createAdminClient();
  const out: ImportResult = { created: 0, updated: 0, failed: [] };

  const todo: { n: number; s: StudentRecord }[] = [];
  for (const r of rows) {
    const v = validateStudentRow(r, depts, batch);
    const reg = String(r.cells.reg_no ?? "").trim().toUpperCase();
    if (!v.value) out.failed.push({ n: r.n, reg_no: reg, reason: v.errors.join("; ") });
    else todo.push({ n: r.n, s: v.value });
  }
  const regs = todo.map((t) => t.s.reg_no);
  const { data: existing } = regs.length ? await db.from("students").select("reg_no, department_id").in("reg_no", regs) : { data: [] };
  const deptOf = new Map((existing ?? []).map((e) => [e.reg_no, e.department_id]));

  const queue = todo.filter((t) => {
    const d = deptOf.get(t.s.reg_no);
    if (d && d !== t.s.department_id) {
      out.failed.push({ n: t.n, reg_no: t.s.reg_no, reason: "REG.NO. already exists in another department" });
      return false;
    }
    return true;
  });

  // Small worker pool: fast enough for a few hundred rows, gentle on the Auth admin API.
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (next < queue.length) {
      const t = queue[next++];
      try {
        const kind = await importOne(db, t.s);
        out[kind]++;
      } catch (e) {
        out.failed.push({ n: t.n, reg_no: t.s.reg_no, reason: e instanceof Error ? e.message : "Unknown error" });
      }
    }
  }));

  await logAudit({
    actor_id: me.id, action: "students_imported", entity: "students",
    details: { created: out.created, updated: out.updated, failed: out.failed.length, batch },
  });
  revalidatePath("/staff/students"); revalidatePath("/admin/students");
  return out;
}

const STATUSES = ["active", "placed", "opted_out"];

export async function setStudentStatus(formData: FormData) {
  const me = await requireAnyRole(["admin", "staff"]);
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !STATUSES.includes(status)) return;
  const db = createAdminClient();
  const { data: st } = await db.from("students").select("id, department_id, status").eq("id", id).single();
  if (!st || (me.role === "staff" && st.department_id !== me.department_id)) return;
  const { error } = await db.from("students").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) { console.error("[student status]", error.message); return; }
  await logAudit({ actor_id: me.id, action: "student_status_changed", entity: "student", entity_id: id, details: { from: st.status, to: status } });
  revalidatePath("/staff/students"); revalidatePath("/admin/students");
}

/**
 * Staff (own department) or admin: sets a student's password back to their reg no and forces a change
 * at the next login. Every open session of the student is ended.
 */
export async function resetStudentPassword(formData: FormData) {
  const me = await requireAnyRole(["admin", "staff"]);
  const id = String(formData.get("id") ?? "");
  const back = `/${me.role}/students/${id}`;
  const db = createAdminClient();
  const { data: st } = await db.from("students").select("id, reg_no, department_id, user_id").eq("id", id).maybeSingle();
  if (!st || (me.role === "staff" && st.department_id !== me.department_id)) redirect(`/${me.role}/students`);
  if (!st.user_id) redirect(`${back}?error=nologin`);

  // Force-change first: if a later step fails, the student still cannot keep using an old password unchanged.
  const { error: flagErr } = await db.from("profiles").update({ must_change_password: true }).eq("id", st.user_id);
  if (flagErr) redirect(`${back}?error=reset`);
  const { error } = await db.auth.admin.updateUserById(st.user_id, { password: st.reg_no });
  if (error) { console.error("[student reset]", error.message); redirect(`${back}?error=reset`); }
  const { error: revokeErr } = await db.rpc("revoke_user_sessions", { uid: st.user_id });
  if (revokeErr) console.error("[student reset] session revoke failed:", revokeErr.message);

  await logAudit({ actor_id: me.id, action: "student_password_reset", entity: "student", entity_id: st.id, details: { reg_no: st.reg_no } });
  redirect(`${back}?ok=reset`);
}
