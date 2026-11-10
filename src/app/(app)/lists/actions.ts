"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, ListEntry, ListType } from "@/lib/types";

const COLS = "id, list_type, name, sort_order, archived, swatch_hex, unit";
const HEX = /^#[0-9A-Fa-f]{6}$/;

export async function createListEntry(
  listType: ListType,
  name: string,
  extra: { swatch_hex?: string | null; unit?: string | null } = {},
): Promise<ActionResult<ListEntry>> {
  await requireUser();
  const clean = name.trim();
  if (!clean) return { ok: false, error: "Enter a name." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("list_entries")
    .insert({
      list_type: listType,
      name: clean,
      swatch_hex: extra.swatch_hex && HEX.test(extra.swatch_hex) ? extra.swatch_hex : null,
      unit: extra.unit?.trim() || null,
    })
    .select(COLS)
    .single();
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/lists");
  return { ok: true, data };
}

export async function updateListEntry(
  id: string,
  patch: { name?: string; swatch_hex?: string | null; unit?: string | null; archived?: boolean },
): Promise<ActionResult> {
  await requireUser();
  const update: { name?: string; swatch_hex?: string | null; unit?: string | null; archived?: boolean } = {};
  if (patch.name !== undefined) {
    const clean = patch.name.trim();
    if (!clean) return { ok: false, error: "Name can't be empty." };
    update.name = clean;
  }
  if (patch.swatch_hex !== undefined) update.swatch_hex = patch.swatch_hex && HEX.test(patch.swatch_hex) ? patch.swatch_hex : null;
  if (patch.unit !== undefined) update.unit = patch.unit?.trim() || null;
  if (patch.archived !== undefined) update.archived = patch.archived;

  const supabase = await createClient();
  const { error } = await supabase.from("list_entries").update(update).eq("id", id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/lists");
  return { ok: true, data: undefined };
}

export async function reorderListEntries(ids: string[]): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_list_entries", { p_ids: ids });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/lists");
  return { ok: true, data: undefined };
}

/** Permanent delete: admins only, and only when nothing uses the entry. */
export async function deleteListEntry(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: usage } = await supabase.rpc("list_entry_usage", { p_id: id });
  if (usage && usage > 0) {
    return {
      ok: false,
      error: `This is used in ${usage} ${usage === 1 ? "place" : "places"}, so it can't be deleted. Archive it to hide it from pickers.`,
    };
  }
  const { error } = await supabase.from("list_entries").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/lists");
  return { ok: true, data: undefined };
}
