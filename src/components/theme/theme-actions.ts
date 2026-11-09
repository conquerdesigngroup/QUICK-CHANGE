"use server";

import { createClient } from "@/lib/supabase/server";
import type { ThemePref } from "@/lib/types";

/** Persist the signed-in user's theme preference to their profile. */
export async function saveThemePreference(theme: ThemePref) {
  if (!["system", "dark", "light"].includes(theme)) return;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return;
  await supabase.from("profiles").update({ theme }).eq("id", userId);
}
