// Usage (PowerShell): node --env-file=.env.local scripts/create-admin.mjs admin@college.edu "Admin Name" "TempPass123"
import { createClient } from "@supabase/supabase-js";

const [email, name, password] = process.argv.slice(2);
if (!email || !name || !password) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs <email> "<name>" "<temp password>"');
  process.exit(1);
}
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (error) throw error;
const { error: pErr } = await sb.from("profiles").insert({
  id: data.user.id, role: "admin", full_name: name, must_change_password: true,
});
if (pErr) {
  await sb.auth.admin.deleteUser(data.user.id); // do not leave an orphan login behind
  throw pErr;
}
console.log("Admin created:", email, "(must change password on first login)");
