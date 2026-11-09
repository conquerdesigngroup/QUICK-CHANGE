#!/usr/bin/env node
// Bootstrap the first admin account (there is no public sign-up).
// Usage: node --env-file=.env.local scripts/create-admin.mjs "Full Name" email@example.com 'password'
import { createClient } from "@supabase/supabase-js";

const [fullName, email, password] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!fullName || !email || !password) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs "Full Name" email password');
  process.exit(1);
}
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (e.g. in .env.local).");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: fullName, role: "admin" },
});
if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}
// The first account is made admin by the database; this also covers later admins.
await supabase.from("profiles").update({ role: "admin" }).eq("id", data.user.id);
console.log(`Admin ready: ${email}`);
