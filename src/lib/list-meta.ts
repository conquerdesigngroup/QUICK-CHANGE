import type { ListType } from "@/lib/types";

export type ListMeta = { type: ListType; label: string; singular: string; hint?: string };

/** Every Manage Lists tab, in display order. */
export const LIST_META: ListMeta[] = [
  { type: "category", label: "Categories", singular: "category" },
  { type: "style", label: "Styles", singular: "style" },
  { type: "tag", label: "Tags & Labels", singular: "tag" },
  { type: "character", label: "Characters", singular: "character" },
  { type: "item", label: "Items", singular: "item", hint: "Piece types such as tutu, bodice, or headpiece." },
  { type: "color", label: "Colors", singular: "color", hint: "Add a swatch so colors are easy to spot." },
  { type: "material", label: "Materials", singular: "material" },
  { type: "size", label: "Sizes", singular: "size", hint: "Order these from smallest to largest." },
  { type: "size_field", label: "Size Fields", singular: "size field", hint: "Measurements you can record per size, such as chest or inseam." },
  { type: "location", label: "Storage Locations", singular: "location" },
  { type: "condition", label: "Conditions", singular: "condition" },
];

export const LIST_LABEL = Object.fromEntries(LIST_META.map((m) => [m.type, m])) as Record<ListType, ListMeta>;
