import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCostume } from "@/lib/costumes";
import { getLists } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { Swatch } from "@/components/list-picker";
import { PhotoGallery, PhotoStrip } from "@/components/photo-gallery";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/page";
import { formatDate } from "@/lib/format";
import { CostumeActions } from "./costume-actions";

export const metadata: Metadata = { title: "Costume" };

export default function CostumePage({ params }: PageProps<"/inventory/[id]">) {
  return (
    <PageFrame>
      <>
        <Link href="/inventory" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-text">
          <ChevronLeft className="size-4" /> Inventory
        </Link>
        <Suspense
          fallback={
            <div className="grid gap-6 lg:grid-cols-2">
              <Skeleton className="aspect-[4/3]" />
              <Skeleton className="h-80" />
            </div>
          }
        >
          <CostumeDetail params={params} />
        </Suspense>
      </>
    </PageFrame>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-subtle uppercase">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

async function CostumeDetail({ params }: { params: PageProps<"/inventory/[id]">["params"] }) {
  const me = await requireUser();
  const { id } = await params;
  const [costume, lists] = await Promise.all([getCostume(id), getLists()]);
  if (!costume) notFound();

  const supabase = await createClient();
  const { data: history } = await supabase
    .from("checkout_item_details")
    .select("id, recipient_name, recipient_type, assigned_dancer_name, event_name, date_out, item_name, size_name, quantity, quantity_returned, quantity_out, last_returned")
    .eq("costume_id", id)
    .order("date_out", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  const byId = new Map(lists.map((l) => [l.id, l]));
  const name = (lid: string | null) => (lid ? byId.get(lid)?.name : undefined);
  const show = [costume.show_name, costume.show_year].filter(Boolean).join(" · ");
  const sizeOrder = (sid: string) => byId.get(sid)?.sort_order ?? 0;
  const fields = lists.filter((l) => l.list_type === "size_field");

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start">
      <PhotoGallery ownerId={costume.id} photos={costume.photos} title={costume.title} />

      <div className="space-y-5">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={costume.status} />
            {costume.archived && <Badge>Archived</Badge>}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{costume.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {[name(costume.category_id), name(costume.style_id), show].filter(Boolean).join(" · ") || "No category yet"}
          </p>
          <div className="mt-4">
            <CostumeActions id={costume.id} title={costume.title} archived={costume.archived} isAdmin={me.role === "admin"} />
          </div>
        </div>

        <Card className="p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <Detail label="Quantity">
              <span className="tabular-nums">{costume.total_quantity}</span> total
              {costume.out_quantity > 0 && <span className="text-muted"> · {costume.out_quantity} out</span>}
            </Detail>
            <Detail label="Character">{name(costume.character_id) ?? <span className="text-subtle">None</span>}</Detail>
            <Detail label="Storage">{name(costume.location_id) ?? <span className="text-subtle">Not set</span>}</Detail>
            <Detail label="Condition">{name(costume.condition_id) ?? <span className="text-subtle">Not set</span>}</Detail>
            <Detail label="Show">{show || <span className="text-subtle">None</span>}</Detail>
            <Detail label="Cost">{costume.cost != null ? `$${Number(costume.cost).toFixed(2)}` : <span className="text-subtle">Not set</span>}</Detail>
          </dl>
          {costume.tag_ids.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-4">
              {costume.tag_ids.map((t) => (
                <Badge key={t}>{name(t)}</Badge>
              ))}
            </div>
          )}
          {costume.notes && <p className="mt-4 border-t border-border pt-4 text-sm whitespace-pre-wrap text-muted">{costume.notes}</p>}
        </Card>
      </div>

      <section className="lg:col-span-2">
        <h2 className="mb-3 text-lg font-semibold">Pieces</h2>
        {costume.pieces.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">
            No pieces yet.{" "}
            <Link href={`/inventory/${costume.id}/edit`} className="text-primary underline-offset-4 hover:underline">
              Add the tutu, bodice, and so on
            </Link>{" "}
            to track sizes and quantities.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {costume.pieces.map((p) => {
              const itemName = name(p.item_id) ?? "Piece";
              const total = p.sizes.reduce((s, r) => s + r.quantity, 0);
              return (
                <Card key={p.id} className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold">{itemName}</h3>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {p.color_ids.map((c) => (
                          <span key={c} className="inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-0.5 text-xs">
                            <Swatch hex={byId.get(c)?.swatch_hex ?? null} className="size-3" />
                            {name(c)}
                          </span>
                        ))}
                        {p.material_ids.map((m) => (
                          <span key={m} className="rounded-full px-2.5 py-0.5 text-xs text-muted ring-1 ring-border">
                            {name(m)}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="shrink-0 text-sm text-muted tabular-nums">{total} total</span>
                  </div>
                  {p.sizes.length > 0 && (
                    <ul className="divide-y divide-border rounded-xl bg-surface-2/60 text-sm">
                      {[...p.sizes]
                        .sort((a, b) => sizeOrder(a.size_id) - sizeOrder(b.size_id))
                        .map((s) => {
                          const measures = fields.filter((f) => s.measurements[f.id]).map((f) => `${f.name} ${s.measurements[f.id]}${f.unit ? ` ${f.unit}` : ""}`);
                          return (
                            <li key={s.id} className="px-3 py-2">
                              <div className="flex items-center justify-between gap-3">
                                <span className="font-medium">{name(s.size_id)}</span>
                                <span className="tabular-nums">
                                  {s.out_quantity > 0 ? (
                                    <>
                                      <span className="text-warning">{s.quantity - s.out_quantity} in</span>
                                      <span className="text-muted"> of {s.quantity}</span>
                                    </>
                                  ) : (
                                    s.quantity
                                  )}
                                </span>
                              </div>
                              {measures.length > 0 && <p className="mt-0.5 text-xs text-muted">{measures.join(" · ")}</p>}
                            </li>
                          );
                        })}
                    </ul>
                  )}
                  {p.notes && <p className="text-sm whitespace-pre-wrap text-muted">{p.notes}</p>}
                  <PhotoStrip ownerId={p.id} photos={p.photos} label={itemName} />
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="lg:col-span-2">
        <h2 className="mb-3 text-lg font-semibold">Check-out history</h2>
        {!history?.length ? (
          <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">This costume hasn&apos;t been checked out yet.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-medium">
                    {h.recipient_name}
                    {h.assigned_dancer_name && <span className="font-normal text-muted"> · {h.assigned_dancer_name}</span>}
                  </p>
                  <p className="text-muted">
                    {[h.item_name ?? "Whole costume", h.size_name, `Qty ${h.quantity}`, h.event_name].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-muted">{formatDate(h.date_out)}</p>
                  {(h.quantity_out ?? 0) > 0 ? (
                    <Badge tone="warning">{h.quantity_out} still out</Badge>
                  ) : (
                    <span className="text-xs text-subtle">Returned {formatDate(h.last_returned)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
