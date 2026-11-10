"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Plus, Search, Trash2, UserRound, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormMessage, Input, inputClasses } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import { deleteClass, deleteDancer, saveClass, saveDancer } from "./actions";

type Dancer = {
  id: string;
  full_name: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  notes: string | null;
  active: boolean;
};
type ClassRow = { id: string; name: string; season: string | null; notes: string | null; active: boolean; member_ids: string[] };

type Mode = { kind: "dancer"; dancer?: Dancer } | { kind: "class"; cls?: ClassRow } | null;

export function DancersManager({
  dancers,
  classes,
  outByDancer,
  outByClass,
  isAdmin,
}: {
  dancers: Dancer[];
  classes: ClassRow[];
  outByDancer: Record<string, number>;
  outByClass: Record<string, number>;
  isAdmin: boolean;
}) {
  const [tab, setTab] = useState<"dancers" | "classes">("dancers");
  const [mode, setMode] = useState<Mode>(null);
  const [query, setQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const q = query.trim().toLowerCase();

  const shownDancers = dancers.filter((d) => (showInactive || d.active) && (!q || d.full_name.toLowerCase().includes(q) || d.contact_name?.toLowerCase().includes(q)));
  const shownClasses = classes.filter((c) => (showInactive || c.active) && (!q || c.name.toLowerCase().includes(q) || c.season?.toLowerCase().includes(q)));
  const inactiveCount = tab === "dancers" ? dancers.filter((d) => !d.active).length : classes.filter((c) => !c.active).length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" className="flex rounded-2xl bg-surface-2 p-1">
          {(
            [
              ["dancers", `Dancers · ${dancers.filter((d) => d.active).length}`],
              ["classes", `Classes · ${classes.filter((c) => c.active).length}`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="tab"
              type="button"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn("h-10 rounded-xl px-4 text-sm font-medium transition-all", tab === value ? "bg-surface text-text shadow-card ring-1 ring-primary/40" : "text-muted hover:text-text")}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1 basis-48">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tab === "dancers" ? "Find a dancer" : "Find a class"} aria-label="Search" className="pl-10" />
        </div>
        <Button onClick={() => setMode(tab === "dancers" ? { kind: "dancer" } : { kind: "class" })}>
          <Plus className="size-4" /> {tab === "dancers" ? "Add dancer" : "Add class"}
        </Button>
      </div>

      {tab === "dancers" ? (
        shownDancers.length === 0 ? (
          <EmptyState icon={UserRound} title={q ? "No dancers match" : "No dancers yet"}>
            {q ? "Try a different name." : "Add dancers so you can check costumes out to them."}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {shownDancers.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => setMode({ kind: "dancer", dancer: d })} className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2", !d.active && "opacity-60")}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-3 text-sm font-semibold">{d.full_name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.full_name}</span>
                    <span className="block truncate text-sm text-muted">
                      {[d.contact_name, d.contact_phone ?? d.contact_email].filter(Boolean).join(" · ") ||
                        classes.filter((c) => c.member_ids.includes(d.id)).map((c) => c.name).join(", ") ||
                        "No contact info"}
                    </span>
                  </span>
                  {outByDancer[d.id] ? <Badge tone="warning">{outByDancer[d.id]} out</Badge> : null}
                  {!d.active && <Badge>Inactive</Badge>}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : shownClasses.length === 0 ? (
        <EmptyState icon={Users} title={q ? "No classes match" : "No classes yet"}>
          {q ? "Try a different name." : "Group dancers into classes to check out many costumes at once."}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shownClasses.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setMode({ kind: "class", cls: c })} className={cn("w-full rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:border-border-strong", !c.active && "opacity-60")}>
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="block text-sm text-muted">{c.season ?? "No season set"}</span>
                  </span>
                  {outByClass[c.id] ? <Badge tone="warning">{outByClass[c.id]} out</Badge> : !c.active ? <Badge>Inactive</Badge> : null}
                </span>
                <span className="mt-3 flex items-center gap-2 text-sm text-muted">
                  <Users className="size-4" />
                  {c.member_ids.length} {c.member_ids.length === 1 ? "dancer" : "dancers"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {inactiveCount > 0 && (
        <button type="button" onClick={() => setShowInactive((s) => !s)} className="mt-3 text-sm text-muted underline-offset-4 hover:text-text hover:underline">
          {showInactive ? "Hide inactive" : `Show ${inactiveCount} inactive`}
        </button>
      )}

      <Dialog open={mode?.kind === "dancer"} onClose={() => setMode(null)} title={mode?.kind === "dancer" && mode.dancer ? "Edit dancer" : "Add dancer"}>
        {mode?.kind === "dancer" && <DancerForm key={mode.dancer?.id ?? "new"} dancer={mode.dancer} isAdmin={isAdmin} onDone={() => setMode(null)} />}
      </Dialog>
      <Dialog open={mode?.kind === "class"} onClose={() => setMode(null)} title={mode?.kind === "class" && mode.cls ? "Edit class" : "Add class"}>
        {mode?.kind === "class" && <ClassForm key={mode.cls?.id ?? "new"} cls={mode.cls} dancers={dancers} isAdmin={isAdmin} onDone={() => setMode(null)} />}
      </Dialog>
    </>
  );
}

function ActiveToggle({ checked, onChange, hint }: { checked: boolean; onChange: (v: boolean) => void; hint: string }) {
  return (
    <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-2">
      <span>
        <span className="block text-sm font-medium">Active</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[var(--primary)]" />
    </label>
  );
}

function DeleteRow({ label, onDelete, pending }: { label: string; onDelete: () => void; pending: boolean }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div className="flex gap-2">
      <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>
        Keep
      </Button>
      <Button variant="danger" className="flex-1" disabled={pending} onClick={onDelete}>
        <Trash2 className="size-4" /> Delete for good
      </Button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirm(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-danger hover:bg-danger-soft">
      <Trash2 className="size-4" /> {label}
    </button>
  );
}

function DancerForm({ dancer, isAdmin, onDone }: { dancer?: Dancer; isAdmin: boolean; onDone: () => void }) {
  const [f, setF] = useState({
    full_name: dancer?.full_name ?? "",
    contact_name: dancer?.contact_name ?? "",
    contact_phone: dancer?.contact_phone ?? "",
    contact_email: dancer?.contact_email ?? "",
    notes: dancer?.notes ?? "",
    active: dancer?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      else onDone();
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveDancer({ id: dancer?.id, ...f }));
      }}
      className="space-y-4"
    >
      <Field label="Name" htmlFor="dancer-name">
        <Input id="dancer-name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required autoFocus={!dancer} autoComplete="off" />
      </Field>
      <Field label="Parent or contact" htmlFor="dancer-contact">
        <Input id="dancer-contact" value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} autoComplete="off" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" htmlFor="dancer-phone">
          <Input id="dancer-phone" type="tel" value={f.contact_phone} onChange={(e) => setF({ ...f, contact_phone: e.target.value })} autoComplete="off" />
        </Field>
        <Field label="Email" htmlFor="dancer-email">
          <Input id="dancer-email" type="email" value={f.contact_email} onChange={(e) => setF({ ...f, contact_email: e.target.value })} autoComplete="off" />
        </Field>
      </div>
      <Field label="Notes" htmlFor="dancer-notes">
        <textarea id="dancer-notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={cn(inputClasses, "h-auto py-2.5 sm:h-auto")} />
      </Field>
      {dancer && <ActiveToggle checked={f.active} onChange={(active) => setF({ ...f, active })} hint="Inactive dancers are hidden from check-out." />}
      <FormMessage error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} {dancer ? "Save changes" : "Add dancer"}
      </Button>
      {dancer && isAdmin && <DeleteRow label="Delete dancer" pending={pending} onDelete={() => run(() => deleteDancer(dancer.id))} />}
    </form>
  );
}

function ClassForm({ cls, dancers, isAdmin, onDone }: { cls?: ClassRow; dancers: Dancer[]; isAdmin: boolean; onDone: () => void }) {
  const [f, setF] = useState({ name: cls?.name ?? "", season: cls?.season ?? "", notes: cls?.notes ?? "", active: cls?.active ?? true });
  const [members, setMembers] = useState<string[]>(cls?.member_ids ?? []);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const q = query.trim().toLowerCase();
  const options = dancers.filter((d) => (d.active || members.includes(d.id)) && (!q || d.full_name.toLowerCase().includes(q)));
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      else onDone();
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveClass({ id: cls?.id, ...f, member_ids: members }));
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <Field label="Class or group name" htmlFor="class-name">
          <Input id="class-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus={!cls} autoComplete="off" />
        </Field>
        <Field label="Season" htmlFor="class-season">
          <Input id="class-season" value={f.season} onChange={(e) => setF({ ...f, season: e.target.value })} placeholder="2026-27" autoComplete="off" />
        </Field>
      </div>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium">Dancers</span>
          <span className="text-xs text-muted">{members.length} selected</span>
        </div>
        {dancers.length > 6 && <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a dancer" aria-label="Find a dancer" />}
        {dancers.length === 0 ? (
          <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">Add dancers first, then put them in this class.</p>
        ) : (
          <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl bg-surface-2 p-1">
            {options.map((d) => {
              const on = members.includes(d.id);
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setMembers(on ? members.filter((m) => m !== d.id) : [...members, d.id])}
                    className={cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-surface-3", on && "bg-primary-soft")}
                  >
                    <span className={cn("flex size-5 items-center justify-center rounded-md ring-1", on ? "bg-primary text-white ring-primary" : "ring-border-strong")}>{on && <Check className="size-3.5" />}</span>
                    {d.full_name}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Field label="Notes" htmlFor="class-notes">
        <textarea id="class-notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={cn(inputClasses, "h-auto py-2.5 sm:h-auto")} />
      </Field>
      {cls && <ActiveToggle checked={f.active} onChange={(active) => setF({ ...f, active })} hint="Inactive classes are hidden from check-out." />}
      <FormMessage error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} {cls ? "Save changes" : "Add class"}
      </Button>
      {cls && isAdmin && <DeleteRow label="Delete class" pending={pending} onDelete={() => run(() => deleteClass(cls.id))} />}
    </form>
  );
}
