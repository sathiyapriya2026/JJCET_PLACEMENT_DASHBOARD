"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";
import { closeHr, openHr, pinMatches, requireHr } from "@/lib/hr-pin";
import { checkHr, dupKey, parseWhen, type HrRaw } from "@/lib/hr";

const MAX_PIN_TRIES = 5, WINDOW_MIN = 15;

/** Checks the 4-digit PIN. Wrong tries are counted per admin, so a PIN cannot be guessed by brute force. */
export async function unlockHr(formData: FormData) {
  const me = await requireProfile("admin");
  const db = createAdminClient();
  const key = `hrpin:${me.id}`;
  const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();
  const pin = String(formData.get("pin") ?? "").trim();

  const { count } = await db.from("login_attempts").select("*", { count: "exact", head: true }).eq("username", key).gte("created_at", since);
  if ((count ?? 0) >= MAX_PIN_TRIES) redirect("/admin/hr/unlock?error=locked");
  if (!/^\d{4}$/.test(pin) || !pinMatches(pin)) {
    await db.from("login_attempts").insert({ username: key, ip: null });
    redirect("/admin/hr/unlock?error=wrong");
  }
  await db.from("login_attempts").delete().eq("username", key);
  await openHr(me.id);
  redirect("/admin/hr");
}

export async function lockHr() {
  await closeHr();
  redirect("/admin/hr/unlock?ok=locked");
}

type SavedRow = { id: string };

/** Creates or updates a contact from the form. */
export async function saveContact(formData: FormData) {
  const me = await requireHr();
  const id = String(formData.get("id") ?? "");
  const get = (k: string) => String(formData.get(k) ?? "");
  const r = checkHr({ company: get("company"), hr_name: get("hr_name"), phone: get("phone"), email: get("email"), status: get("status"), appointment: get("appointment"), reminder: get("reminder"), designation: get("designation"), notes: get("notes") });
  const back = id ? `/admin/hr/${id}` : "/admin/hr/new";
  if (!r.value) redirect(`${back}?error=${encodeURIComponent(r.errors.join(". "))}`);
  const db = createAdminClient();
  // A changed reminder time makes it pending again; an unchanged one keeps its done state.
  if (id) {
    const { data: old } = await db.from("hr_contacts").select("reminder_at, reminder_done").eq("id", id).maybeSingle();
    if (!old) redirect("/admin/hr");
    const same = old.reminder_at && r.value.reminder_at && new Date(old.reminder_at).getTime() === new Date(r.value.reminder_at).getTime();
    const { error } = await db.from("hr_contacts").update({ ...r.value, reminder_done: same ? old.reminder_done : false, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) redirect(`${back}?error=${encodeURIComponent("Could not save the changes.")}`);
    await logAudit({ actor_id: me.id, action: "hr_contact_edited", entity: "hr_contact", entity_id: id, details: { company: r.value.company, hr_name: r.value.hr_name } });
    revalidatePath("/admin/hr");
    redirect(`/admin/hr/${id}?ok=saved`);
  }
  const { data, error } = await db.from("hr_contacts").insert({ ...r.value, created_by: me.id }).select("id").single<SavedRow>();
  if (error || !data) redirect(`${back}?error=${encodeURIComponent("Could not save the contact.")}`);
  await logAudit({ actor_id: me.id, action: "hr_contact_created", entity: "hr_contact", entity_id: data.id, details: { company: r.value.company, hr_name: r.value.hr_name } });
  revalidatePath("/admin/hr");
  redirect(`/admin/hr/${data.id}?ok=created`);
}

export async function deleteContact(formData: FormData) {
  const me = await requireHr();
  const id = String(formData.get("id") ?? "");
  const db = createAdminClient();
  const { data: c } = await db.from("hr_contacts").select("company, hr_name").eq("id", id).maybeSingle();
  if (!c) redirect("/admin/hr");
  const { error } = await db.from("hr_contacts").delete().eq("id", id);
  if (error) redirect(`/admin/hr/${id}?error=${encodeURIComponent("Could not delete the contact.")}`);
  await logAudit({ actor_id: me.id, action: "hr_contact_deleted", entity: "hr_contact", entity_id: id, details: { company: c.company, hr_name: c.hr_name } });
  revalidatePath("/admin/hr");
  redirect("/admin/hr?ok=deleted");
}

/** Logs a call or meeting, and can move the status and set the next reminder in the same step. */
export async function addFollowup(formData: FormData) {
  const me = await requireHr();
  const id = String(formData.get("id") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const status = String(formData.get("status") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const back = `/admin/hr/${id}`;
  if (!note) redirect(`${back}?error=${encodeURIComponent("Write what happened in the follow-up.")}`);
  const next = parseWhen(String(formData.get("next_reminder") ?? ""), "Next reminder");
  if (!next.ok) redirect(`${back}?error=${encodeURIComponent(next.error)}`);
  const db = createAdminClient();
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { last_contacted_at: now, updated_at: now };
  if (status) patch.status = status;
  if (next.value) { patch.reminder_at = next.value; patch.reminder_done = false; }
  else patch.reminder_done = true; // this follow-up answers the pending reminder
  const [{ error: e1 }, { error: e2 }] = await Promise.all([
    db.from("hr_followups").insert({ contact_id: id, note, status: status || null, created_by: me.id }),
    db.from("hr_contacts").update(patch).eq("id", id),
  ]);
  if (e1 || e2) redirect(`${back}?error=${encodeURIComponent("Could not save the follow-up.")}`);
  revalidatePath("/admin/hr");
  redirect(`${back}?ok=followup`);
}

export async function markReminderDone(formData: FormData) {
  await requireHr();
  const id = String(formData.get("id") ?? "");
  await createAdminClient().from("hr_contacts").update({ reminder_done: true, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/hr");
  const back = String(formData.get("back") ?? "");
  redirect(back.startsWith("/admin/hr") ? back : "/admin/hr");
}

// ---- Bulk upload ----

export type HrRowResult = { n: number; company: string; hr_name: string; errors: string[]; duplicate: boolean };

async function existingKeys() {
  const db = createAdminClient();
  const keys = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("hr_contacts").select("company, hr_name, email").range(from, from + 999);
    data?.forEach((c) => keys.add(dupKey(c)));
    if ((data?.length ?? 0) < 1000) break;
  }
  return keys;
}

/** Checks every row before anything is saved: problems, and contacts that are already in HR Connect. */
export async function previewHrRows(rows: HrRaw[]): Promise<HrRowResult[]> {
  await requireHr();
  const seen = await existingKeys();
  return rows.map((r) => {
    const c = checkHr(r.cells);
    const base = { n: r.n, company: r.cells.company ?? "", hr_name: r.cells.hr_name ?? "" };
    if (!c.value) return { ...base, errors: c.errors, duplicate: false };
    const k = dupKey(c.value);
    const duplicate = seen.has(k);
    seen.add(k);
    return { ...base, errors: [], duplicate };
  });
}

/** Saves one chunk of checked rows. Rows already present (same mail + company, or same company + HR name) are skipped. */
export async function importHrChunk(rows: HrRaw[]): Promise<{ created: number; skipped: number }> {
  const me = await requireHr();
  const seen = await existingKeys();
  const toInsert: Record<string, unknown>[] = [];
  let skipped = 0;
  for (const r of rows) {
    const c = checkHr(r.cells);
    if (!c.value) { skipped++; continue; }
    const k = dupKey(c.value);
    if (seen.has(k)) { skipped++; continue; }
    seen.add(k);
    toInsert.push({ ...c.value, created_by: me.id });
  }
  if (toInsert.length) {
    const { error } = await createAdminClient().from("hr_contacts").insert(toInsert);
    if (error) throw new Error("Could not save some rows. Upload the file again; contacts already saved are skipped.");
  }
  return { created: toInsert.length, skipped };
}

export async function finishHrImport(created: number, skipped: number, failed: number) {
  const me = await requireHr();
  await logAudit({ actor_id: me.id, action: "hr_contacts_imported", entity: "hr_contact", details: { created, skipped, failed } });
  revalidatePath("/admin/hr");
}
