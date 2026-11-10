import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, SearchX, Shirt } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getShows, UUID_RE } from "@/lib/costumes";
import { getLists, signPhotoUrls } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/page";
import type { CostumeStatus } from "@/lib/types";
import { InventoryToolbar } from "./inventory-toolbar";

/* eslint-disable @next/next/no-img-element -- private signed URLs, already resized on upload */

export const metadata: Metadata = { title: "Inventory" };

const PAGE_SIZE = 48;
type SP = Record<string, string | string[] | undefined>;

export default function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  return (
    <PageFrame>
      <>
        <PageHeader
          title="Inventory"
          actions={
            <Link href="/inventory/new" className={buttonClasses("primary", "md", "hidden lg:inline-flex")}>
              <Plus className="size-4" /> Add costume
            </Link>
          }
        />
        <Suspense fallback={<GridSkeleton />}>
          <Inventory searchParams={searchParams} />
        </Suspense>
      </>
    </PageFrame>
  );
}

function GridSkeleton() {
  return (
    <>
      <Skeleton className="mb-5 h-12" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[4/5]" />
        ))}
      </div>
    </>
  );
}

const one = (sp: SP, key: string) => {
  const v = sp[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};
const ids = (sp: SP, key: string) => one(sp, key).split(",").filter((v) => UUID_RE.test(v));

/** "sugar plu" -> "sugar:* & plu:*" so results update as you type. */
function toTsQuery(input: string) {
  const terms = input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return terms.slice(0, 8).map((t) => `${t}:*`).join(" & ");
}

async function Inventory({ searchParams }: { searchParams: PageProps<"/inventory">["searchParams"] }) {
  await requireUser();
  const sp = (await searchParams) as SP;
  const [lists, shows] = await Promise.all([getLists(), getShows()]);
  const supabase = await createClient();

  const page = Math.max(1, Math.min(50, parseInt(one(sp, "page") || "1", 10) || 1));
  const view = one(sp, "view") === "list" ? "list" : "grid";
  const sort = one(sp, "sort");
  const status = one(sp, "status");
  const tsq = toTsQuery(one(sp, "q"));

  let query = supabase
    .from("costume_cards")
    .select("id, title, category_name, style_name, show_name, show_year, location_name, total_quantity, out_quantity, status, piece_count, cover_path, cover_thumb_path, archived", { count: "exact" })
    .eq("archived", Boolean(one(sp, "archived")));

  if (tsq) query = query.textSearch("document", tsq, { config: "simple" });
  const [cat] = ids(sp, "cat");
  const [style] = ids(sp, "style");
  const [char] = ids(sp, "char");
  const [loc] = ids(sp, "loc");
  if (cat) query = query.eq("category_id", cat);
  if (style) query = query.eq("style_id", style);
  if (char) query = query.eq("character_id", char);
  if (loc) query = query.eq("location_id", loc);
  const tags = ids(sp, "tag");
  if (tags.length) query = query.contains("tag_ids", tags);
  const [color] = ids(sp, "color");
  const [material] = ids(sp, "material");
  const [size] = ids(sp, "size");
  if (color) query = query.contains("color_ids", [color]);
  if (material) query = query.contains("material_ids", [material]);
  if (size) query = query.contains("size_ids", [size]);
  if (status === "available" || status === "partially_checked_out" || status === "checked_out") query = query.eq("status", status);
  if (one(sp, "show")) query = query.eq("show_name", one(sp, "show"));

  if (sort === "title") query = query.order("title");
  else if (sort === "show") query = query.order("show_year", { ascending: false, nullsFirst: false }).order("show_name", { nullsFirst: false }).order("title");
  else query = query.order("updated_at", { ascending: false });

  const { data, count, error } = await query.range(0, page * PAGE_SIZE - 1);
  const costumes = data ?? [];
  const urls = await signPhotoUrls(costumes.map((c) => c.cover_thumb_path ?? c.cover_path));
  const filtered = Object.keys(sp).some((k) => !["view", "sort", "page"].includes(k) && one(sp, k));

  const moreParams = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && k !== "page" ? [[k, v]] : [])));
  moreParams.set("page", String(page + 1));

  return (
    <>
      <InventoryToolbar lists={lists} shows={[...new Set(shows.map((s) => s.show_name))]} total={error ? null : (count ?? 0)} />

      {error && <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger">Couldn&apos;t load costumes: {error.message}</p>}

      {!error && costumes.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="No costumes match">
            Try a different search, or clear a filter.
          </EmptyState>
        ) : (
          <EmptyState
            icon={Shirt}
            title="No costumes yet"
            action={
              <Link href="/inventory/new" className={buttonClasses("primary", "lg")}>
                <Plus className="size-5" /> Add your first costume
              </Link>
            }
          >
            Add a costume with its photos, pieces, and sizes. It shows up here right away.
          </EmptyState>
        )
      ) : view === "grid" ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4 2xl:grid-cols-5">
          {costumes.map((c) => {
            const src = urls[c.cover_thumb_path ?? c.cover_path ?? ""];
            return (
              <li key={c.id}>
                <Link href={`/inventory/${c.id}`} className="group block overflow-hidden rounded-2xl border border-border bg-surface transition-all hover:border-border-strong hover:shadow-card focus-visible:outline-2 focus-visible:outline-ring">
                  <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
                    {src ? (
                      <img src={src} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-subtle">
                        <Shirt className="size-10" strokeWidth={1.25} />
                      </div>
                    )}
                    <StatusBadge status={(c.status ?? "available") as CostumeStatus} solid className="absolute top-2 left-2" />
                  </div>
                  <div className="p-3">
                    <p className="truncate font-medium">{c.title}</p>
                    <p className="mt-0.5 flex items-center justify-between gap-2 text-sm text-muted">
                      <span className="truncate">{c.category_name ?? "Uncategorized"}</span>
                      <span className="shrink-0 tabular-nums">Qty {c.total_quantity ?? 0}</span>
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {costumes.map((c) => {
            const src = urls[c.cover_thumb_path ?? c.cover_path ?? ""];
            return (
              <li key={c.id}>
                <Link href={`/inventory/${c.id}`} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2 sm:gap-4 sm:px-4">
                  <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                    {src ? (
                      <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-subtle">
                        <Shirt className="size-6" strokeWidth={1.25} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.title}</p>
                    <p className="truncate text-sm text-muted">
                      {[c.category_name, c.style_name, [c.show_name, c.show_year].filter(Boolean).join(" "), c.location_name].filter(Boolean).join(" · ") || "Uncategorized"}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-sm text-muted tabular-nums sm:block">Qty {c.total_quantity ?? 0}</span>
                  <StatusBadge status={(c.status ?? "available") as CostumeStatus} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {(count ?? 0) > costumes.length && (
        <div className="mt-6 flex justify-center">
          <Link href={`/inventory?${moreParams.toString()}`} scroll={false} className={buttonClasses("secondary", "lg")}>
            Show more ({(count ?? 0) - costumes.length} left)
          </Link>
        </div>
      )}
    </>
  );
}
