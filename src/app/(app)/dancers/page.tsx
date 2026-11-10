import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/page-frame";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { DancersManager } from "./dancers-manager";

export const metadata: Metadata = { title: "Dancers & Classes" };

export default function DancersPage() {
  return (
    <PageFrame>
      <PageHeader title="Dancers & Classes" description="The people and groups costumes go out to." />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Dancers />
      </Suspense>
    </PageFrame>
  );
}

async function Dancers() {
  const me = await requireUser();
  const supabase = await createClient();
  const [dancers, classes, out] = await Promise.all([
    supabase.from("dancers").select("id, full_name, contact_name, contact_phone, contact_email, notes, active").order("full_name"),
    supabase.from("classes").select("id, name, season, notes, active, class_members(dancer_id)").order("name"),
    supabase.from("checkout_item_details").select("dancer_id, class_id, assigned_dancer_id, quantity_out").gt("quantity_out", 0),
  ]);
  if (dancers.error || classes.error) {
    return <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger">Couldn&apos;t load: {(dancers.error ?? classes.error)?.message}</p>;
  }
  const outByDancer: Record<string, number> = {};
  const outByClass: Record<string, number> = {};
  for (const row of out.data ?? []) {
    const q = row.quantity_out ?? 0;
    const dancer = row.dancer_id ?? row.assigned_dancer_id;
    if (dancer) outByDancer[dancer] = (outByDancer[dancer] ?? 0) + q;
    if (row.class_id) outByClass[row.class_id] = (outByClass[row.class_id] ?? 0) + q;
  }
  return (
    <DancersManager
      dancers={dancers.data}
      classes={classes.data.map((c) => ({ ...c, member_ids: c.class_members.map((m) => m.dancer_id) }))}
      outByDancer={outByDancer}
      outByClass={outByClass}
      isAdmin={me.role === "admin"}
    />
  );
}
