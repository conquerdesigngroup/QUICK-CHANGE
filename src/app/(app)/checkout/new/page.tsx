import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { requireUser } from "@/lib/auth";
import { getLists } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { ListSkeleton, PageHeader } from "@/components/ui/page";
import { searchCheckoutCostumes } from "../actions";
import { CheckoutBuilder } from "./checkout-builder";

export const metadata: Metadata = { title: "New check-out" };

export default function NewCheckoutPage({ searchParams }: PageProps<"/checkout/new">) {
  return (
    <PageFrame>
      <div className="mx-auto max-w-3xl">
        <Link href="/checkout" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text">
          <ChevronLeft className="size-4" /> Check-Out
        </Link>
        <PageHeader title="New check-out" />
      </div>
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <Builder searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

async function Builder({ searchParams }: { searchParams: PageProps<"/checkout/new">["searchParams"] }) {
  await requireUser();
  const sp = await searchParams;
  const costumeId = typeof sp.costume === "string" ? sp.costume : undefined;
  const supabase = await createClient();
  const [dancers, classes, lists, costumes, events] = await Promise.all([
    supabase.from("dancers").select("id, full_name").eq("active", true).order("full_name"),
    supabase.from("classes").select("id, name, season, class_members(dancer_id)").eq("active", true).order("name"),
    getLists(),
    searchCheckoutCostumes("", costumeId),
    supabase.from("checkouts").select("event_name").not("event_name", "is", null).order("created_at", { ascending: false }).limit(200),
  ]);
  return (
    <CheckoutBuilder
      dancers={dancers.data ?? []}
      classes={(classes.data ?? []).map((c) => ({ id: c.id, name: c.name, season: c.season, member_ids: c.class_members.map((m) => m.dancer_id) }))}
      conditions={lists.filter((l) => l.list_type === "condition" && !l.archived).map((l) => ({ id: l.id, name: l.name }))}
      initialCostumes={costumes}
      preselectId={costumeId}
      events={[...new Set((events.data ?? []).map((e) => e.event_name).filter((e): e is string => Boolean(e)))]}
    />
  );
}
