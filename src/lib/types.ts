// Hand-written app types for Stage 1. Replace/augment with generated
// Supabase types (`supabase gen types typescript`) once the project is linked.

export type AppRole = "admin" | "team_member";
export type ThemePref = "system" | "dark" | "light";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: AppRole;
  theme: ThemePref;
  active: boolean;
  is_super_admin: boolean;
  created_at: string;
  updated_at: string;
};

export type ListType =
  | "category"
  | "style"
  | "tag"
  | "character"
  | "item"
  | "color"
  | "material"
  | "size"
  | "size_field"
  | "location"
  | "condition";

export type CostumeStatus = "available" | "partially_checked_out" | "checked_out";

export type ActivityAction =
  | "create"
  | "update"
  | "delete"
  | "archive"
  | "unarchive"
  | "check_out"
  | "check_in"
  | "photo_upload"
  | "login"
  | "logout";

export type ListEntry = {
  id: string;
  list_type: ListType;
  name: string;
  sort_order: number;
  archived: boolean;
  swatch_hex: string | null;
  unit: string | null;
};

export type PhotoView = {
  id: string;
  url: string;
  thumbUrl: string;
  is_cover: boolean;
};

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
