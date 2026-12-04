import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** The signed-in user's profile, or null. Deduped per request. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, theme, active, is_super_admin, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle<Profile>();
  return data ?? null;
});

/** Require an active signed-in user; redirects to /login otherwise. */
export async function requireUser(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.active) redirect("/login?error=inactive");
  return profile;
}

/** Require an active admin; team members are sent back to Inventory. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireUser();
  if (profile.role !== "admin") redirect("/inventory");
  return profile;
}

/** Require the super admin (audit log access); everyone else goes back to Inventory. */
export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await requireAdmin();
  if (!profile.is_super_admin) redirect("/inventory");
  return profile;
}

export function displayName(p: Pick<Profile, "full_name" | "email">) {
  return p.full_name?.trim() || p.email;
}

export function initials(p: Pick<Profile, "full_name" | "email">) {
  const name = displayName(p);
  const parts = name.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}
