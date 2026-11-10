import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ListEntry } from "@/lib/types";

/** All list entries (every list), ordered. Lists are small, so one query serves every picker. */
export const getLists = cache(async (): Promise<ListEntry[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("list_entries")
    .select("id, list_type, name, sort_order, archived, swatch_hex, unit")
    .order("list_type")
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
});

/** Signed URLs for private photo paths. Returns a path -> url map. */
export async function signPhotoUrls(paths: Array<string | null | undefined>): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.storage.from("photos").createSignedUrls(unique, 60 * 60 * 6);
  const out: Record<string, string> = {};
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  }
  return out;
}

/** Turn a database error into something a person can act on. */
export function friendlyError(error: { message: string; code?: string } | null | undefined, fallback = "Something went wrong.") {
  if (!error) return fallback;
  if (error.code === "23503") return "This is still in use, so it can't be deleted. Archive it instead.";
  if (error.code === "23505") return "That name already exists.";
  if (error.code === "42501") return "You don't have permission to do that.";
  return error.message || fallback;
}
