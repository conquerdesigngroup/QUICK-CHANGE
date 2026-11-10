"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export type CostumePayload = {
  id?: string;
  title: string;
  character_id: string | null;
  category_id: string | null;
  style_id: string | null;
  location_id: string | null;
  condition_id: string | null;
  show_name: string;
  show_year: string;
  cost: string;
  notes: string;
  tag_ids: string[];
  pieces: {
    id?: string;
    item_id: string | null;
    notes: string;
    color_ids: string[];
    material_ids: string[];
    sizes: { size_id: string | null; quantity: number; measurements: Record<string, string> }[];
  }[];
};

export async function saveCostume(payload: CostumePayload): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  if (!payload.title.trim()) return { ok: false, error: "Give the costume a title." };
  if (payload.show_year && !/^\d{4}$/.test(payload.show_year)) return { ok: false, error: "Year should be four digits, like 2026." };
  if (payload.cost && !/^\d+(\.\d{1,2})?$/.test(payload.cost)) return { ok: false, error: "Cost should be a number, like 45 or 45.50." };
  for (const [i, piece] of payload.pieces.entries()) {
    if (!piece.item_id) return { ok: false, error: `Choose an item for piece ${i + 1}, or remove it.` };
    const seen = new Set<string>();
    for (const s of piece.sizes) {
      if (!s.size_id) return { ok: false, error: `Choose a size for every size row on piece ${i + 1}, or remove the empty row.` };
      if (seen.has(s.size_id)) return { ok: false, error: `Piece ${i + 1} lists the same size twice.` };
      seen.add(s.size_id);
    }
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_costume", { p: payload });
  if (error) {
    if (error.code === "23503") {
      return { ok: false, error: "A piece you removed has check-out history, so it can't be deleted. Set its quantities to 0 instead." };
    }
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath("/inventory");
  return { ok: true, data: { id: data } };
}

export async function duplicateCostume(id: string): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_costume", { p_id: id });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/inventory");
  redirect(`/inventory/${data}/edit`);
}

export async function setCostumeArchived(id: string, archived: boolean): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("costumes").update({ archived }).eq("id", id);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/inventory");
  return { ok: true, data: undefined };
}

/** Permanent delete: admins only. Blocked when the costume has check-out history. */
export async function deleteCostume(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { data: pieces } = await supabase.from("costume_pieces").select("id").eq("costume_id", id);
  const { data: photos } = await supabase
    .from("photos")
    .select("storage_path, thumb_path")
    .in("owner_id", [id, ...(pieces ?? []).map((p) => p.id)]);

  const { error } = await supabase.from("costumes").delete().eq("id", id);
  if (error) {
    if (error.code === "23503") {
      return { ok: false, error: "This costume has check-out history, so it can't be deleted. Archive it instead." };
    }
    return { ok: false, error: friendlyError(error) };
  }
  const paths = (photos ?? []).flatMap((p) => [p.storage_path, p.thumb_path]).filter((p): p is string => Boolean(p));
  if (paths.length) await supabase.storage.from("photos").remove(paths);
  revalidatePath("/inventory");
  redirect("/inventory");
}

export async function setCoverPhoto(photoId: string): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { data: photo } = await supabase.from("photos").select("owner_type, owner_id").eq("id", photoId).maybeSingle();
  if (!photo) return { ok: false, error: "Photo not found." };
  await supabase.from("photos").update({ is_cover: false }).eq("owner_type", photo.owner_type).eq("owner_id", photo.owner_id).eq("is_cover", true);
  const { error } = await supabase.from("photos").update({ is_cover: true }).eq("id", photoId);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/inventory");
  return { ok: true, data: undefined };
}

export async function deletePhoto(photoId: string): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("photos")
    .select("owner_type, owner_id, storage_path, thumb_path, is_cover")
    .eq("id", photoId)
    .maybeSingle();
  if (!photo) return { ok: false, error: "Photo not found." };
  const { error } = await supabase.from("photos").delete().eq("id", photoId);
  if (error) return { ok: false, error: friendlyError(error) };
  await supabase.storage.from("photos").remove([photo.storage_path, photo.thumb_path].filter((p): p is string => Boolean(p)));
  if (photo.is_cover) {
    // promote the next photo to cover
    const { data: next } = await supabase
      .from("photos")
      .select("id")
      .eq("owner_type", photo.owner_type)
      .eq("owner_id", photo.owner_id)
      .order("sort_order")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (next) await supabase.from("photos").update({ is_cover: true }).eq("id", next.id);
  }
  revalidatePath("/inventory");
  return { ok: true, data: undefined };
}
