import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { requireUser } from "@/lib/auth";
import { getLists, signPhotoUrls } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { buttonClasses } from "@/components/ui/button";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { CheckoutBoard, type BoardItem } from "./checkout-board";

export const metadata: Metadata = { title: "Check-Out" };

export default function CheckoutPage() {
  return (
    <PageFrame>
      <PageHeader
        title="Check-Out"
        description="Costumes out with dancers and classes."
        actions={
          <Link href="/checkout/new" className={buttonClasses("primary", "md")}>
            <Plus className="size-4" /> New check-out
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Board />
      </Suspense>
    </PageFrame>
  );
}

async function Board() {
  await requireUser();
  const supabase = await createClient();
  const [{ data, error }, lists] = await Promise.all([
    supabase
      .from("checkout_item_details")
      .select(
        "id, checkout_id, costume_id, quantity, quantity_returned, quantity_out, assigned_dancer_name, condition_out_name, recipient_type, recipient_name, event_name, date_out, expected_return_date, checkout_notes, costume_title, item_name, size_name, last_returned, cover_thumb_path",
      )
      .order("date_out", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1500),
    getLists(),
  ]);
  if (error) {
    return <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger">Couldn&apos;t load check-outs: {error.message}</p>;
  }
  const urls = await signPhotoUrls((data ?? []).map((r) => r.cover_thumb_path));
  const items: BoardItem[] = (data ?? []).map((r) => ({
    id: r.id!,
    checkout_id: r.checkout_id!,
    costume_id: r.costume_id!,
    costume_title: r.costume_title ?? "Costume",
    item_name: r.item_name,
    size_name: r.size_name,
    quantity: r.quantity ?? 0,
    quantity_returned: r.quantity_returned ?? 0,
    quantity_out: r.quantity_out ?? 0,
    assigned_dancer_name: r.assigned_dancer_name,
    condition_out_name: r.condition_out_name,
    recipient_type: r.recipient_type === "class" ? "class" : "dancer",
    recipient_name: r.recipient_name ?? "Unknown",
    event_name: r.event_name,
    date_out: r.date_out ?? "",
    expected_return_date: r.expected_return_date,
    checkout_notes: r.checkout_notes,
    last_returned: r.last_returned,
    thumbUrl: urls[r.cover_thumb_path ?? ""] ?? null,
  }));
  const conditions = lists.filter((l) => l.list_type === "condition" && !l.archived).map((l) => ({ id: l.id, name: l.name }));
  return <CheckoutBoard items={items} conditions={conditions} />;
}
