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
  | "login";
