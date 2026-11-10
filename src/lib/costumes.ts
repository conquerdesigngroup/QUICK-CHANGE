import "server-only";
import { createClient } from "@/lib/supabase/server";
import { signPhotoUrls } from "@/lib/data";
import type { CostumeStatus, PhotoView } from "@/lib/types";

export type SizeRowData = {
  id: string;
  size_id: string;
  quantity: number;
  out_quantity: number;
  measurements: Record<string, string>;
};

export type PieceData = {
  id: string;
  item_id: string;
  notes: string | null;
  color_ids: string[];
  material_ids: string[];
  sizes: SizeRowData[];
  photos: PhotoView[];
};

export type CostumeData = {
  id: string;
  title: string;
  character_id: string | null;
  category_id: string | null;
  style_id: string | null;
  location_id: string | null;
  condition_id: string | null;
  show_name: string | null;
  show_year: number | null;
  cost: number | null;
  notes: string | null;
  archived: boolean;
  updated_at: string;
  tag_ids: string[];
  pieces: PieceData[];
  photos: PhotoView[];
  status: CostumeStatus;
  total_quantity: number;
  out_quantity: number;
};

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One costume with everything the detail page and edit form need. */
export async function getCostume(id: string): Promise<CostumeData | null> {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const { data: c, error } = await supabase
    .from("costumes")
    .select(
      `id, title, character_id, category_id, style_id, location_id, condition_id, show_name, show_year, cost, notes, archived, updated_at,
       costume_tags(tag_id),
       costume_pieces(id, item_id, notes, sort_order,
         piece_colors(color_id),
         piece_materials(material_id),
         piece_sizes(id, size_id, quantity, piece_size_measurements(size_field_id, value)))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!c) return null;

  const pieceIds = c.costume_pieces.map((p) => p.id);
  const [{ data: photoRows }, { data: stockRows }, { data: stock }] = await Promise.all([
    supabase
      .from("photos")
      .select("id, owner_type, owner_id, storage_path, thumb_path, is_cover, sort_order, created_at")
      .in("owner_id", [id, ...pieceIds])
      .order("is_cover", { ascending: false })
      .order("sort_order")
      .order("created_at"),
    supabase.from("piece_size_stock").select("piece_size_id, out_quantity").eq("costume_id", id),
    supabase.from("costume_stock").select("status, total_quantity, out_quantity").eq("costume_id", id).maybeSingle(),
  ]);

  const urls = await signPhotoUrls((photoRows ?? []).flatMap((p) => [p.storage_path, p.thumb_path]));
  const photosFor = (ownerType: string, ownerId: string): PhotoView[] =>
    (photoRows ?? [])
      .filter((p) => p.owner_type === ownerType && p.owner_id === ownerId && urls[p.storage_path])
      .map((p) => ({
        id: p.id,
        url: urls[p.storage_path],
        thumbUrl: (p.thumb_path && urls[p.thumb_path]) || urls[p.storage_path],
        is_cover: p.is_cover,
      }));
  const outBySize = new Map((stockRows ?? []).map((s) => [s.piece_size_id, s.out_quantity ?? 0]));

  return {
    id: c.id,
    title: c.title,
    character_id: c.character_id,
    category_id: c.category_id,
    style_id: c.style_id,
    location_id: c.location_id,
    condition_id: c.condition_id,
    show_name: c.show_name,
    show_year: c.show_year,
    cost: c.cost,
    notes: c.notes,
    archived: c.archived,
    updated_at: c.updated_at,
    tag_ids: c.costume_tags.map((t) => t.tag_id),
    pieces: [...c.costume_pieces]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => ({
        id: p.id,
        item_id: p.item_id,
        notes: p.notes,
        color_ids: p.piece_colors.map((x) => x.color_id),
        material_ids: p.piece_materials.map((x) => x.material_id),
        sizes: p.piece_sizes.map((s) => ({
          id: s.id,
          size_id: s.size_id,
          quantity: s.quantity,
          out_quantity: outBySize.get(s.id) ?? 0,
          measurements: Object.fromEntries(s.piece_size_measurements.map((m) => [m.size_field_id, m.value])),
        })),
        photos: photosFor("piece", p.id),
      })),
    photos: photosFor("costume", c.id),
    status: (stock?.status ?? "available") as CostumeStatus,
    total_quantity: stock?.total_quantity ?? 0,
    out_quantity: stock?.out_quantity ?? 0,
  };
}

/** Distinct show names already in use, for suggestions and the Show filter. */
export async function getShows(): Promise<{ show_name: string; show_year: number | null }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("costume_shows").select("show_name, show_year").order("show_year", { ascending: false }).order("show_name");
  return (data ?? []).filter((s): s is { show_name: string; show_year: number | null } => Boolean(s.show_name));
}
