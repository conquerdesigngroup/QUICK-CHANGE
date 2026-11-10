"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, Loader2, Minus, Plus, Search, Shirt, UserRound, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormMessage, Input, Select, inputClasses } from "@/components/ui/field";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createCheckout, searchCheckoutCostumes, type CheckoutPayload, type PickCostume } from "../actions";

/* eslint-disable @next/next/no-img-element -- private signed thumbnails */

type Person = { id: string; full_name: string };
type ClassRow = { id: string; name: string; season: string | null; member_ids: string[] };

/** One selected piece + size (or a whole costume). `assignees` has one slot per unit when going to a class. */
type Line = {
  key: string;
  costume_id: string;
  costume_title: string;
  piece_id: string | null;
  item_name: string | null;
  size_id: string | null;
  size_name: string | null;
  quantity: number;
  max: number | null;
  assignees: (string | null)[];
};

const lineKey = (costume: string, piece: string | null, size: string | null) => `${costume}|${piece ?? ""}|${size ?? ""}`;

export function CheckoutBuilder(props: {
  dancers: Person[];
  classes: ClassRow[];
  conditions: { id: string; name: string }[];
  initialCostumes: PickCostume[];
  preselectId?: string;
  events: string[];
}) {
  const { bfcacheId } = useRouter();
  return <Builder key={bfcacheId} {...props} />;
}

function Builder({
  dancers,
  classes,
  conditions,
  initialCostumes,
  preselectId,
  events,
}: {
  dancers: Person[];
  classes: ClassRow[];
  conditions: { id: string; name: string }[];
  initialCostumes: PickCostume[];
  preselectId?: string;
  events: string[];
}) {
  const router = useRouter();
  const [recipientType, setRecipientType] = useState<"dancer" | "class">("dancer");
  const [recipientId, setRecipientId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [eventName, setEventName] = useState("");
  const [dateOut, setDateOut] = useState(todayISO);
  const [expected, setExpected] = useState("");
  const [conditionOut, setConditionOut] = useState("");
  const [notes, setNotes] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(initialCostumes);
  const [expanded, setExpanded] = useState<string | null>(preselectId ?? null);
  const [searching, startSearch] = useTransition();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => () => setSaving(false), []);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const cls = recipientType === "class" ? classes.find((c) => c.id === recipientId) : undefined;
  const members = useMemo(() => (cls ? dancers.filter((d) => cls.member_ids.includes(d.id)) : []), [cls, dancers]);
  const recipientName = recipientType === "dancer" ? dancers.find((d) => d.id === recipientId)?.full_name : cls?.name;
  const totalUnits = lines.reduce((s, l) => s + l.quantity, 0);

  const onSearch = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => startSearch(async () => setResults(await searchCheckoutCostumes(value))), 250);
  };

  const qtyOf = (key: string) => lines.find((l) => l.key === key)?.quantity ?? 0;

  const setQty = (base: Omit<Line, "quantity" | "assignees">, quantity: number) => {
    const q = Math.max(0, base.max === null ? quantity : Math.min(base.max, quantity));
    setLines((prev) => {
      const existing = prev.find((l) => l.key === base.key);
      if (q === 0) return prev.filter((l) => l.key !== base.key);
      const assignees = Array.from({ length: q }, (_, i) => existing?.assignees[i] ?? null);
      if (existing) return prev.map((l) => (l.key === base.key ? { ...l, quantity: q, assignees } : l));
      return [...prev, { ...base, quantity: q, assignees }];
    });
  };

  const baseFor = (c: PickCostume, piece?: PickCostume["pieces"][number], size?: PickCostume["pieces"][number]["sizes"][number]) => ({
    key: lineKey(c.id, piece?.piece_id ?? null, size?.size_id ?? null),
    costume_id: c.id,
    costume_title: c.title,
    piece_id: piece?.piece_id ?? null,
    item_name: piece?.item_name ?? null,
    size_id: size?.size_id ?? null,
    size_name: size?.size_name ?? null,
    max: size ? size.available : null,
  });

  const submit = async () => {
    setError(null);
    if (!recipientId) return setError("Choose who this is going to.");
    if (!lines.length) return setError("Add at least one costume or piece.");
    setSaving(true);
    const items: CheckoutPayload["items"] = [];
    for (const l of lines) {
      // One row per assigned dancer; unassigned units stay together.
      const counts = new Map<string | null, number>();
      for (const a of recipientType === "class" ? l.assignees : l.assignees.map(() => null)) counts.set(a, (counts.get(a) ?? 0) + 1);
      for (const [assignee, quantity] of counts) {
        items.push({ costume_id: l.costume_id, piece_id: l.piece_id, size_id: l.size_id, quantity, assigned_dancer_id: assignee, condition_out_id: conditionOut || null });
      }
    }
    const res = await createCheckout({
      recipient_type: recipientType,
      dancer_id: recipientType === "dancer" ? recipientId : null,
      class_id: recipientType === "class" ? recipientId : null,
      event_name: eventName,
      date_out: dateOut,
      expected_return_date: expected,
      notes,
      items,
    });
    if (!res.ok) {
      setError(res.error);
      setSaving(false);
      return;
    }
    router.push("/checkout");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24">
      {/* Who */}
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Who is it going to?</h2>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-2 p-1.5" role="radiogroup" aria-label="Recipient type">
          {(
            [
              ["dancer", "One dancer", UserRound],
              ["class", "Class or group", Users],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={recipientType === value}
              onClick={() => {
                setRecipientType(value);
                setRecipientId(null);
                setLines((prev) => prev.map((l) => ({ ...l, assignees: l.assignees.map(() => null) })));
              }}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all",
                recipientType === value ? "bg-surface text-text shadow-card ring-1 ring-primary/40" : "text-muted hover:text-text",
              )}
            >
              <Icon className={cn("size-4", recipientType === value && "text-primary")} /> {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          id="recipient"
          onClick={() => setPicking(true)}
          className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3.5 text-left hover:border-border-strong"
        >
          <span className={recipientName ? "font-medium" : "text-subtle"}>
            {recipientName ?? (recipientType === "dancer" ? "Choose a dancer" : "Choose a class")}
            {cls && <span className="ml-2 font-normal text-muted">{members.length} dancers</span>}
          </span>
          <ChevronDown className="size-4 text-subtle" />
        </button>
      </Card>

      {/* What */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">What&apos;s going out?</h2>
          {totalUnits > 0 && <span className="text-sm font-medium text-primary tabular-nums">{totalUnits} selected</span>}
        </div>
        <div className="relative">
          {searching ? (
            <Loader2 className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 animate-spin text-primary" />
          ) : (
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
          )}
          <Input id="costume-search" value={query} onChange={(e) => onSearch(e.target.value)} placeholder="Search costumes" aria-label="Search costumes" className="pl-10" />
        </div>

        {results.length === 0 ? (
          <p className="rounded-xl bg-surface-2 px-4 py-6 text-center text-sm text-muted">{query ? "No costumes match that search." : "No costumes in inventory yet."}</p>
        ) : (
          <ul className="space-y-2">
            {results.map((c) => {
              const open = expanded === c.id;
              const chosen = lines.filter((l) => l.costume_id === c.id).reduce((s, l) => s + l.quantity, 0);
              const availableRows = c.pieces.flatMap((p) => p.sizes.map((s) => ({ p, s }))).filter((r) => r.s.available > 0);
              const whole = baseFor(c);
              return (
                <li key={c.id} className={cn("overflow-hidden rounded-2xl border bg-surface transition-colors", chosen ? "border-primary/50" : "border-border")}>
                  <button type="button" onClick={() => setExpanded(open ? null : c.id)} aria-expanded={open} className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-surface-2">
                    <span className="size-12 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                      {c.thumbUrl ? (
                        <img src={c.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
                      ) : (
                        <span className="flex size-full items-center justify-center text-subtle">
                          <Shirt className="size-5" strokeWidth={1.25} />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.title}</span>
                      <span className="block truncate text-sm text-muted">
                        {c.pieces.length ? `${availableRows.reduce((s, r) => s + r.s.available, 0)} available across ${c.pieces.length} ${c.pieces.length === 1 ? "piece" : "pieces"}` : (c.category ?? "No pieces listed")}
                      </span>
                    </span>
                    {chosen > 0 && <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-on-primary tabular-nums">{chosen}</span>}
                    <ChevronDown className={cn("size-4 shrink-0 text-subtle transition-transform", open && "rotate-180")} />
                  </button>

                  {open && (
                    <div className="space-y-3 border-t border-border p-3">
                      {c.pieces.length === 0 ? (
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm">Whole costume</span>
                          <Stepper value={qtyOf(whole.key)} max={null} onChange={(q) => setQty(whole, q)} label={c.title} />
                        </div>
                      ) : (
                        <>
                          {availableRows.length > 1 && (
                            <div className="flex flex-wrap gap-2">
                              <button type="button" onClick={() => availableRows.forEach((r) => setQty(baseFor(c, r.p, r.s), r.s.available))} className="h-9 rounded-full bg-surface-2 px-3 text-sm font-medium ring-1 ring-border hover:bg-surface-3">
                                Select everything available
                              </button>
                              {chosen > 0 && (
                                <button type="button" onClick={() => setLines((prev) => prev.filter((l) => l.costume_id !== c.id))} className="h-9 rounded-full px-3 text-sm text-muted hover:text-text">
                                  Clear
                                </button>
                              )}
                            </div>
                          )}
                          {c.pieces.map((p) => (
                            <div key={p.piece_id}>
                              <p className="mb-1 text-xs font-medium tracking-wide text-subtle uppercase">{p.item_name}</p>
                              <ul className="divide-y divide-border rounded-xl bg-surface-2/60">
                                {p.sizes.map((s) => {
                                  const base = baseFor(c, p, s);
                                  return (
                                    <li key={s.size_id} className="flex items-center justify-between gap-3 py-1.5 pr-1.5 pl-3">
                                      <span className="min-w-0">
                                        <span className="block text-sm font-medium">{s.size_name}</span>
                                        <span className={cn("block text-xs", s.available ? "text-muted" : "text-warning")}>
                                          {s.available ? `${s.available} of ${s.quantity} available` : "All checked out"}
                                        </span>
                                      </span>
                                      <Stepper value={qtyOf(base.key)} max={s.available} onChange={(q) => setQty(base, q)} label={`${p.item_name} ${s.size_name}`} />
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Selected lines */}
      {lines.length > 0 && (
        <Card className="space-y-3 p-5 sm:p-6">
          <h2 className="font-semibold">Going out</h2>
          <ul className="divide-y divide-border">
            {lines.map((l) => (
              <li key={l.key} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{l.costume_title}</p>
                    <p className="truncate text-sm text-muted">{[l.item_name ?? "Whole costume", l.size_name].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className="text-sm font-medium tabular-nums">× {l.quantity}</span>
                  <button type="button" onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))} aria-label={`Remove ${l.costume_title} ${l.item_name ?? ""} ${l.size_name ?? ""}`} className="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-danger-soft hover:text-danger">
                    <X className="size-4" />
                  </button>
                </div>
                {cls && members.length > 0 && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {l.assignees.map((a, i) => (
                      <Select
                        key={i}
                        value={a ?? ""}
                        onChange={(e) =>
                          setLines((prev) => prev.map((x) => (x.key === l.key ? { ...x, assignees: x.assignees.map((v, j) => (j === i ? e.target.value || null : v)) } : x)))
                        }
                        aria-label={`Dancer for ${l.item_name ?? l.costume_title} ${l.size_name ?? ""} #${i + 1}`}
                        className="h-10 text-sm sm:h-10"
                      >
                        <option value="">Not assigned to a dancer</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.full_name}
                          </option>
                        ))}
                      </Select>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Details */}
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Details</h2>
        <Field label="Show or event" htmlFor="event">
          <Input id="event" list="event-names" value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder="Spring Recital 2027" autoComplete="off" />
          <datalist id="event-names">
            {events.map((e) => (
              <option key={e} value={e} />
            ))}
          </datalist>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date out" htmlFor="date-out">
            <Input id="date-out" type="date" value={dateOut} onChange={(e) => setDateOut(e.target.value)} required />
          </Field>
          <Field label="Expected back (optional)" htmlFor="expected">
            <Input id="expected" type="date" value={expected} min={dateOut} onChange={(e) => setExpected(e.target.value)} />
          </Field>
        </div>
        <Field label="Condition going out" htmlFor="condition-out">
          <Select id="condition-out" value={conditionOut} onChange={(e) => setConditionOut(e.target.value)}>
            <option value="">Not recorded</option>
            {conditions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Notes" htmlFor="checkout-notes">
          <textarea id="checkout-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={cn(inputClasses, "h-auto py-2.5 sm:h-auto")} />
        </Field>
      </Card>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
        <div className="space-y-2 rounded-2xl border border-border bg-surface/95 p-3 shadow-card backdrop-blur">
          <FormMessage error={error} />
          <Button size="lg" className="w-full" disabled={saving} onClick={() => void submit()}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {totalUnits > 0 ? `Check out ${totalUnits} ${totalUnits === 1 ? "item" : "items"}${recipientName ? ` to ${recipientName}` : ""}` : "Check out"}
          </Button>
        </div>
      </div>

      <Dialog open={picking} onClose={() => setPicking(false)} title={recipientType === "dancer" ? "Choose a dancer" : "Choose a class"}>
        {picking && (
          <RecipientList
            options={recipientType === "dancer" ? dancers.map((d) => ({ id: d.id, label: d.full_name })) : classes.map((c) => ({ id: c.id, label: c.name, sub: [c.season, `${c.member_ids.length} dancers`].filter(Boolean).join(" · ") }))}
            selected={recipientId}
            emptyText={recipientType === "dancer" ? "No dancers yet. Add them under Dancers & Classes." : "No classes yet. Add them under Dancers & Classes."}
            onPick={(id) => {
              setRecipientId(id);
              setPicking(false);
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function Stepper({ value, max, onChange, label }: { value: number; max: number | null; onChange: (v: number) => void; label: string }) {
  const atMax = max !== null && value >= max;
  return (
    <div className={cn("flex shrink-0 items-center rounded-xl border bg-surface", value > 0 ? "border-primary/60" : "border-border")}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value === 0} aria-label={`One fewer ${label}`} className="flex size-11 items-center justify-center text-muted hover:text-text disabled:opacity-30">
        <Minus className="size-4" />
      </button>
      <span className={cn("w-8 text-center font-medium tabular-nums", value > 0 && "text-primary")} aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={atMax} aria-label={`One more ${label}`} className="flex size-11 items-center justify-center text-muted hover:text-text disabled:opacity-30">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function RecipientList({
  options,
  selected,
  onPick,
  emptyText,
}: {
  options: { id: string; label: string; sub?: string }[];
  selected: string | null;
  onPick: (id: string) => void;
  emptyText: string;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  if (options.length === 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>;
  return (
    <div className="space-y-3">
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search" autoFocus />
      <ul className="-mx-2 max-h-[50dvh] space-y-0.5 overflow-y-auto">
        {shown.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => onPick(o.id)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2", selected === o.id && "bg-primary-soft")}>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{o.label}</span>
                {o.sub && <span className="block truncate text-xs text-muted">{o.sub}</span>}
              </span>
              {selected === o.id && <Check className="size-5 text-primary" />}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">No matches.</li>}
      </ul>
    </div>
  );
}
