"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { friendlyError } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

export type DancerInput = {
  id?: string;
  full_name: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  notes: string;
  active: boolean;
};

export type ClassInput = { id?: string; name: string; season: string; notes: string; active: boolean; member_ids: string[] };

const blank = (v: string) => v.trim() || null;

export async function saveDancer(input: DancerInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  if (!input.full_name.trim()) return { ok: false, error: "Enter the dancer's name." };
  const row = {
    full_name: input.full_name.trim(),
    contact_name: blank(input.contact_name),
    contact_phone: blank(input.contact_phone),
    contact_email: blank(input.contact_email),
    notes: blank(input.notes),
    active: input.active,
  };
  const supabase = await createClient();
  const res = input.id
    ? await supabase.from("dancers").update(row).eq("id", input.id).select("id").single()
    : await supabase.from("dancers").insert(row).select("id").single();
  if (res.error) return { ok: false, error: friendlyError(res.error) };
  revalidatePath("/dancers");
  return { ok: true, data: { id: res.data.id } };
}

export async function deleteDancer(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("dancers").delete().eq("id", id);
  if (error) {
    return {
      ok: false,
      error: error.code === "23503" ? "This dancer has check-out history, so they can't be deleted. Mark them inactive instead." : friendlyError(error),
    };
  }
  revalidatePath("/dancers");
  return { ok: true, data: undefined };
}

export async function saveClass(input: ClassInput): Promise<ActionResult<{ id: string }>> {
  await requireUser();
  if (!input.name.trim()) return { ok: false, error: "Enter a class or group name." };
  const row = { name: input.name.trim(), season: blank(input.season), notes: blank(input.notes), active: input.active };
  const supabase = await createClient();
  const res = input.id
    ? await supabase.from("classes").update(row).eq("id", input.id).select("id").single()
    : await supabase.from("classes").insert(row).select("id").single();
  if (res.error) return { ok: false, error: friendlyError(res.error) };
  const classId = res.data.id;

  const { data: existing } = await supabase.from("class_members").select("dancer_id").eq("class_id", classId);
  const have = new Set((existing ?? []).map((m) => m.dancer_id));
  const want = new Set(input.member_ids);
  const remove = [...have].filter((d) => !want.has(d));
  const add = [...want].filter((d) => !have.has(d));
  if (remove.length) {
    const { error } = await supabase.from("class_members").delete().eq("class_id", classId).in("dancer_id", remove);
    if (error) return { ok: false, error: friendlyError(error) };
  }
  if (add.length) {
    const { error } = await supabase.from("class_members").insert(add.map((dancer_id) => ({ class_id: classId, dancer_id })));
    if (error) return { ok: false, error: friendlyError(error) };
  }
  revalidatePath("/dancers");
  return { ok: true, data: { id: classId } };
}

export async function deleteClass(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("classes").delete().eq("id", id);
  if (error) {
    return {
      ok: false,
      error: error.code === "23503" ? "This class has check-out history, so it can't be deleted. Mark it inactive instead." : friendlyError(error),
    };
  }
  revalidatePath("/dancers");
  return { ok: true, data: undefined };
}
