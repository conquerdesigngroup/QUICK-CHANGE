"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { UUID_RE } from "@/lib/costumes";
import { friendlyError, signPhotoUrls } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult, CostumeStatus } from "@/lib/types";

export type PickSize = { size_id: string; size_name: string; quantity: number; available: number };
export type PickPiece = { piece_id: string; item_name: string; sizes: PickSize[] };
export type PickCostume = { id: string; title: string; category: string | null; thumbUrl: string | null; status: CostumeStatus; pieces: PickPiece[] };

/** Costumes for the check-out picker, with what's available per piece and size. */
export async function searchCheckoutCostumes(q: string, includeId?: string): Promise<PickCostume[]> {
  await requireUser();
  const supabase = await createClient();
  const terms = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  let query = supabase
    .from("costume_cards")
    .select("id, title, category_name, status, cover_path, cover_thumb_path")
    .eq("archived", false)
    .order("title")
    .limit(24);
  if (terms.length) query = query.textSearch("document", terms.slice(0, 8).map((t) => `${t}:*`).join(" & "), { config: "simple" });
  const { data: cards } = await query;
  let rows = cards ?? [];

  if (includeId && UUID_RE.test(includeId) && !rows.some((r) => r.id === includeId)) {
    const { data: extra } = await supabase.from("costume_cards").select("id, title, category_name, status, cover_path, cover_thumb_path").eq("id", includeId).maybeSingle();
    if (extra) rows = [extra, ...rows];
  }
  const ids = rows.map((r) => r.id).filter((v): v is string => Boolean(v));
  if (!ids.length) return [];

  const [{ data: stock }, urls] = await Promise.all([
    supabase.from("piece_size_stock").select("costume_id, piece_id, item_name, piece_order, size_id, size_name, size_order, quantity, out_quantity").in("costume_id", ids),
    signPhotoUrls(rows.map((r) => r.cover_thumb_path ?? r.cover_path)),
  ]);

  return rows.map((r) => {
    const mine = (stock ?? []).filter((s) => s.costume_id === r.id).sort((a, b) => (a.piece_order ?? 0) - (b.piece_order ?? 0) || (a.size_order ?? 0) - (b.size_order ?? 0));
    const pieces: PickPiece[] = [];
    for (const s of mine) {
      if (!s.piece_id || !s.size_id) continue;
      let piece = pieces.find((p) => p.piece_id === s.piece_id);
      if (!piece) {
        piece = { piece_id: s.piece_id, item_name: s.item_name ?? "Piece", sizes: [] };
        pieces.push(piece);
      }
      piece.sizes.push({ size_id: s.size_id, size_name: s.size_name ?? "", quantity: s.quantity ?? 0, available: Math.max(0, (s.quantity ?? 0) - (s.out_quantity ?? 0)) });
    }
    return {
      id: r.id!,
      title: r.title ?? "",
      category: r.category_name,
      status: (r.status ?? "available") as CostumeStatus,
      thumbUrl: urls[r.cover_thumb_path ?? r.cover_path ?? ""] ?? null,
      pieces,
    };
  });
}

export type CheckoutPayload = {
  recipient_type: "dancer" | "class";
  dancer_id: string | null;
  class_id: string | null;
  event_name: string;
  date_out: string;
  expected_return_date: string;
  notes: string;
  items: {
    costume_id: string;
    piece_id: string | null;
    size_id: string | null;
    quantity: number;
    assigned_dancer_id: string | null;
    condition_out_id: string | null;
  }[];
};

export async function createCheckout(payload: CheckoutPayload): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  if (payload.recipient_type === "dancer" ? !payload.dancer_id : !payload.class_id) return { ok: false, error: "Choose who this is going to." };
  if (!payload.items.length) return { ok: false, error: "Add at least one costume or piece." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_checkout", { p: payload });
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/checkout");
  revalidatePath("/inventory");
  return { ok: true, data: { id: data } };
}

export type CheckInPayload = {
  date_returned: string;
  condition_in_id: string | null;
  notes: string;
  items: { checkout_item_id: string; quantity: number }[];
};

export async function checkIn(payload: CheckInPayload): Promise<ActionResult<{ count: number }>> {
  await requireUser();
  const items = payload.items.filter((i) => i.quantity > 0);
  if (!items.length) return { ok: false, error: "Nothing to check in." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_in", { p: { ...payload, items } });
  if (error) {
    return { ok: false, error: error.code === "23514" ? "That's more than is still checked out. Refresh and try again." : friendlyError(error) };
  }
  revalidatePath("/checkout");
  revalidatePath("/inventory");
  return { ok: true, data: { count: data } };
}
