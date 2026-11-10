"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeftRight, CalendarClock, Check, Minus, Plus, Shirt, Users, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormMessage, Input, Select, inputClasses } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/page";
import { formatDate, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { checkIn } from "./actions";

export type BoardItem = {
  id: string;
  checkout_id: string;
  costume_id: string;
  costume_title: string;
  item_name: string | null;
  size_name: string | null;
  quantity: number;
  quantity_returned: number;
  quantity_out: number;
  assigned_dancer_name: string | null;
  condition_out_name: string | null;
  recipient_type: "dancer" | "class";
  recipient_name: string;
  event_name: string | null;
  date_out: string;
  expected_return_date: string | null;
  checkout_notes: string | null;
  last_returned: string | null;
  thumbUrl: string | null;
};

type View = "out" | "recipient" | "show" | "history";
const VIEWS: { id: View; label: string }[] = [
  { id: "out", label: "Currently out" },
  { id: "recipient", label: "By recipient" },
  { id: "show", label: "By show" },
  { id: "history", label: "History" },
];

function isOverdue(item: BoardItem) {
  return item.quantity_out > 0 && !!item.expected_return_date && item.expected_return_date < todayISO();
}

function describe(item: BoardItem) {
  return [item.item_name ?? "Whole costume", item.size_name].filter(Boolean).join(" · ");
}

export function CheckoutBoard({ items, conditions }: { items: BoardItem[]; conditions: { id: string; name: string }[] }) {
  const [view, setView] = useState<View>("out");
  const [q, setQ] = useState("");
  const [checking, setChecking] = useState<BoardItem[] | null>(null);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return items;
    return items.filter((i) => {
      const hay = [i.costume_title, i.item_name, i.size_name, i.recipient_name, i.assigned_dancer_name, i.event_name].join(" ").toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [items, q]);

  const open = filtered.filter((i) => i.quantity_out > 0);
  const totalOut = items.reduce((n, i) => n + i.quantity_out, 0);
  const overdue = items.filter(isOverdue).length;

  if (!items.length) {
    return (
      <EmptyState
        icon={ArrowLeftRight}
        title="Nothing checked out"
        action={
          <Link href="/checkout/new" className={buttonClasses("primary", "md")}>
            <Plus className="size-4" /> New check-out
          </Link>
        }
      >
        When a costume goes out to a dancer or a class, it shows up here until it comes back.
      </EmptyState>
    );
  }

  const groups = (keyOf: (i: BoardItem) => string, source: BoardItem[]) => {
    const map = new Map<string, BoardItem[]>();
    for (const i of source) {
      const k = keyOf(i);
      map.set(k, [...(map.get(k) ?? []), i]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        <Badge tone={totalOut ? "primary" : "neutral"}>{totalOut} out</Badge>
        {overdue ? <Badge tone="danger">{overdue} overdue</Badge> : null}
      </div>

      <div className="mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-surface-2 p-1" role="tablist">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={cn(
              "h-10 flex-1 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors",
              view === v.id ? "bg-surface text-text shadow-card" : "text-muted hover:text-text",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by costume, dancer, class, or show" aria-label="Filter check-outs" className="mb-4" />

      {view === "out" &&
        (open.length ? (
          <ItemList items={open} onCheckIn={setChecking} showRecipient />
        ) : (
          <Empty>Everything is back in.</Empty>
        ))}

      {view === "recipient" &&
        (open.length ? (
          <div className="space-y-5">
            {groups((i) => i.recipient_name, open).map(([name, rows]) => (
              <Group
                key={name}
                icon={rows[0].recipient_type === "class" ? Users : User}
                title={name}
                rows={rows}
                onCheckIn={setChecking}
              />
            ))}
          </div>
        ) : (
          <Empty>Everything is back in.</Empty>
        ))}

      {view === "show" &&
        (open.length ? (
          <div className="space-y-5">
            {groups((i) => i.event_name?.trim() || "No show or event", open).map(([name, rows]) => (
              <Group key={name} icon={CalendarClock} title={name} rows={rows} onCheckIn={setChecking} showRecipient />
            ))}
          </div>
        ) : (
          <Empty>Everything is back in.</Empty>
        ))}

      {view === "history" && (filtered.length ? <ItemList items={filtered} onCheckIn={setChecking} showRecipient history /> : <Empty>No matches.</Empty>)}

      <CheckInDialog items={checking} conditions={conditions} onClose={() => setChecking(null)} />
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border-strong px-4 py-10 text-center text-sm text-muted">{children}</p>;
}

function Group({
  icon: Icon,
  title,
  rows,
  onCheckIn,
  showRecipient,
}: {
  icon: typeof Users;
  title: string;
  rows: BoardItem[];
  onCheckIn: (items: BoardItem[]) => void;
  showRecipient?: boolean;
}) {
  const out = rows.reduce((n, r) => n + r.quantity_out, 0);
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <Icon className="size-4 shrink-0 text-primary" />
          <span className="truncate">{title}</span>
          <Badge>{out} out</Badge>
        </h2>
        <Button variant="secondary" size="sm" onClick={() => onCheckIn(rows)}>
          <Check className="size-4" /> Check in all
        </Button>
      </div>
      <ItemList items={rows} onCheckIn={onCheckIn} showRecipient={showRecipient} />
    </section>
  );
}

function ItemList({
  items,
  onCheckIn,
  showRecipient,
  history,
}: {
  items: BoardItem[];
  onCheckIn: (items: BoardItem[]) => void;
  showRecipient?: boolean;
  history?: boolean;
}) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {items.map((i) => {
        const done = i.quantity_out === 0;
        return (
          <li key={i.id} className="flex items-center gap-3 p-3">
            <Link href={`/inventory/${i.costume_id}`} className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-2 text-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.thumbUrl ? <img src={i.thumbUrl} alt="" className="size-full object-cover" /> : <Shirt className="size-6" />}
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/inventory/${i.costume_id}`} className="block truncate font-medium hover:text-primary">
                {i.costume_title}
              </Link>
              <p className="truncate text-sm text-muted">
                {describe(i)}
                {i.quantity > 1 || i.quantity_returned > 0 ? ` · ${done ? i.quantity : `${i.quantity_out} of ${i.quantity}`}${done ? " returned" : " out"}` : ""}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-subtle">
                {showRecipient ? (
                  <span className="text-muted">
                    {i.recipient_name}
                    {i.assigned_dancer_name ? ` (${i.assigned_dancer_name})` : ""}
                  </span>
                ) : i.assigned_dancer_name ? (
                  <span className="text-muted">{i.assigned_dancer_name}</span>
                ) : null}
                <span>Out {formatDate(i.date_out)}</span>
                {history && i.event_name ? <span>{i.event_name}</span> : null}
                {done ? (
                  <Badge tone="accent">Returned {formatDate(i.last_returned)}</Badge>
                ) : isOverdue(i) ? (
                  <Badge tone="danger">Due {formatDate(i.expected_return_date)}</Badge>
                ) : i.expected_return_date ? (
                  <span>Due {formatDate(i.expected_return_date)}</span>
                ) : null}
              </p>
            </div>
            {!done ? (
              <Button variant="secondary" size="sm" onClick={() => onCheckIn([i])} aria-label={`Check in ${i.costume_title} ${describe(i)}`}>
                Check in
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function CheckInDialog({ items, conditions, onClose }: { items: BoardItem[] | null; conditions: { id: string; name: string }[]; onClose: () => void }) {
  return (
    <Dialog open={!!items} onClose={onClose} title="Check in">
      {items ? <CheckInForm key={items.map((i) => i.id).join()} items={items} conditions={conditions} onClose={onClose} /> : null}
    </Dialog>
  );
}

function CheckInForm({ items, conditions, onClose }: { items: BoardItem[]; conditions: { id: string; name: string }[]; onClose: () => void }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>(() => Object.fromEntries(items.map((i) => [i.id, i.quantity_out])));
  const [date, setDate] = useState(todayISO());
  const [condition, setCondition] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const total = Object.values(qty).reduce((a, b) => a + b, 0);

  async function submit() {
    setSaving(true);
    setError(null);
    const res = await checkIn({
      date_returned: date,
      condition_in_id: condition || null,
      notes: notes.trim(),
      items: items.map((i) => ({ checkout_item_id: i.id, quantity: qty[i.id] ?? 0 })),
    });
    setSaving(false);
    if (!res.ok) return setError(res.error);
    onClose();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{i.costume_title}</p>
              <p className="truncate text-xs text-muted">
                {describe(i)}
                {i.assigned_dancer_name ? ` · ${i.assigned_dancer_name}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="flex size-9 items-center justify-center rounded-lg bg-surface-3 text-text disabled:opacity-40"
                disabled={(qty[i.id] ?? 0) <= 0}
                onClick={() => setQty((s) => ({ ...s, [i.id]: Math.max(0, (s[i.id] ?? 0) - 1) }))}
                aria-label="One fewer"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-12 text-center text-sm tabular-nums">
                {qty[i.id] ?? 0} / {i.quantity_out}
              </span>
              <button
                type="button"
                className="flex size-9 items-center justify-center rounded-lg bg-surface-3 text-text disabled:opacity-40"
                disabled={(qty[i.id] ?? 0) >= i.quantity_out}
                onClick={() => setQty((s) => ({ ...s, [i.id]: Math.min(i.quantity_out, (s[i.id] ?? 0) + 1) }))}
                aria-label="One more"
              >
                <Plus className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date returned" htmlFor="ci-date">
          <Input id="ci-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Condition in" htmlFor="ci-cond">
          <Select id="ci-cond" value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="">Not noted</option>
            {conditions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Notes" htmlFor="ci-notes">
        <textarea id="ci-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={cn(inputClasses, "h-auto py-2.5")} placeholder="Damage, missing parts, cleaning needed" />
      </Field>
      <FormMessage error={error} />
      <Button className="w-full" size="lg" disabled={saving || total === 0 || !date} onClick={submit}>
        <Check className="size-4" /> {saving ? "Checking in…" : `Check in ${total} ${total === 1 ? "item" : "items"}`}
      </Button>
    </div>
  );
}
