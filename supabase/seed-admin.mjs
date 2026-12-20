// One-time script: creates the first admin account.
// Usage (from the repo root, with .env.local filled in):
//   npm run seed:admin -- admin@college.edu "Placement Officer"
// It prints a temporary password once. The admin must change it at first login.
// No password is ever stored in the repo.
import { createClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";

const [email, ...nameParts] = process.argv.slice(2);
const fullName = nameParts.join(" ") || "Placement Admin";
if (!email || !email.includes("@")) {
  console.error('Usage: npm run seed:admin -- <email> "<full name>"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
const password = Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join("");

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: { role: "admin", must_change_password: true },
  user_metadata: { full_name: fullName },
});
if (error) {
  console.error("Could not create the auth user:", error.message);
  process.exit(1);
}

const { error: profileError } = await supabase.from("profiles").insert({
  id: data.user.id,
  role: "admin",
  full_name: fullName,
  email,
  must_change_password: true,
});
if (profileError) {
  await supabase.auth.admin.deleteUser(data.user.id);
  console.error("Could not create the profile (did you run the migration?):", profileError.message);
  process.exit(1);
}

console.log(`Admin created: ${email}`);
console.log(`Temporary password (shown once): ${password}`);
console.log("Log in at /login and you will be asked to set a new password.");
