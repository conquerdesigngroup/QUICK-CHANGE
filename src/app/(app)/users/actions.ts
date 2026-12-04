"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/types";

export type UserFormState = { error?: string; success?: string; ok?: boolean } | undefined;

const BAN_FOREVER = "876000h"; // ~100 years

function readRole(v: FormDataEntryValue | null): AppRole {
  return v === "admin" ? "admin" : "team_member";
}

/** A super admin's account can only be changed by that super admin. */
async function guardSuperAdmin(targetId: string, me: { id: string }) {
  if (targetId === me.id) return null;
  const { data } = await createAdminClient().from("profiles").select("is_super_admin").eq("id", targetId).maybeSingle();
  return data?.is_super_admin ? "Only the super admin can change this account." : null;
}

function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

/** Admin creates an account that can sign in immediately (no email confirmation). */
export async function createUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireAdmin();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = readRole(formData.get("role"));

  if (!fullName) return { error: "Enter a name." };
  if (!isEmail(email)) return { error: "Enter a valid email." };
  if (password.length < 8) return { error: "Password needs at least 8 characters." };

  const adminClient = createAdminClient();
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    return { error: /already/i.test(error?.message ?? "") ? "Someone already uses that email." : (error?.message ?? "Couldn't create the account.") };
  }
  // New accounts start deactivated (so a public sign-up can't get in). Set the role and switch this one on.
  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ role, active: true, created_by: admin.id, updated_by: admin.id })
    .eq("id", data.user.id);
  if (profileError) return { error: `Account created, but it couldn't be activated: ${profileError.message}` };
  revalidatePath("/users");
  return { ok: true, success: `${fullName} can now sign in.` };
}

/** Admin edits name, email, role, and active status. */
export async function updateUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = readRole(formData.get("role"));
  const active = formData.get("active") === "on";

  if (!id) return { error: "Missing user." };
  const blocked = await guardSuperAdmin(id, admin);
  if (blocked) return { error: blocked };
  if (!fullName) return { error: "Enter a name." };
  if (!isEmail(email)) return { error: "Enter a valid email." };
  if (id === admin.id && (role !== "admin" || !active)) {
    return { error: "You can't remove your own admin access or deactivate yourself." };
  }

  const supabase = await createClient();
  const { data: current, error: readErr } = await supabase
    .from("profiles")
    .select("email, active")
    .eq("id", id)
    .single();
  if (readErr || !current) return { error: "User not found." };

  const adminApi = createAdminClient().auth.admin;

  if (email !== current.email) {
    const { error } = await adminApi.updateUserById(id, { email, email_confirm: true });
    if (error) return { error: /already/i.test(error.message) ? "Someone already uses that email." : error.message };
  }

  if (active !== current.active) {
    const { error } = await adminApi.updateUserById(id, { ban_duration: active ? "none" : BAN_FOREVER });
    if (error) return { error: error.message };
  }

  // Profile changes go through the admin's own session so the activity log records who did it.
  const { error } = await supabase.from("profiles").update({ full_name: fullName, role, active }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/users");
  return { ok: true, success: "Saved." };
}

/** Admin sets a new password for a team member. */
export async function resetUserPassword(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!id) return { error: "Missing user." };
  const blocked = await guardSuperAdmin(id, admin);
  if (blocked) return { error: blocked };
  if (password.length < 8) return { error: "Password needs at least 8 characters." };

  const service = createAdminClient();
  const { error } = await service.auth.admin.updateUserById(id, { password });
  if (error) return { error: error.message };

  const { data: target } = await service.from("profiles").select("full_name, email").eq("id", id).single();
  await service.from("activity_log").insert({
    user_id: admin.id,
    user_name: admin.full_name || admin.email,
    action: "update",
    entity_type: "profiles",
    entity_id: id,
    entity_name: target?.full_name || target?.email || null,
    before: { password: "(hidden)" },
    after: { password: "reset by admin" },
  });

  return { ok: true, success: "Password reset. Share it with them securely." };
}
