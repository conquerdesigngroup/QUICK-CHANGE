"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormMessage, Input } from "@/components/ui/field";
import { LIST_META } from "@/lib/list-meta";
import type { ListEntry, ListType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createListEntry, deleteListEntry, reorderListEntries, updateListEntry } from "./actions";

type Change =
  | { kind: "add"; entry: ListEntry }
  | { kind: "patch"; id: string; patch: Partial<ListEntry> }
  | { kind: "remove"; id: string }
  | { kind: "order"; ids: string[] };

function reduce(entries: ListEntry[], change: Change): ListEntry[] {
  switch (change.kind) {
    case "add":
      return [...entries, change.entry];
    case "patch":
      return entries.map((e) => (e.id === change.id ? { ...e, ...change.patch } : e));
    case "remove":
      return entries.filter((e) => e.id !== change.id);
    case "order": {
      const rank = new Map(change.ids.map((id, i) => [id, (i + 1) * 10]));
      return entries.map((e) => (rank.has(e.id) ? { ...e, sort_order: rank.get(e.id)! } : e));
    }
  }
}

export function ListsManager({ entries, isAdmin }: { entries: ListEntry[]; isAdmin: boolean }) {
  const [tab, setTab] = useState<ListType>("category");
  const [showArchived, setShowArchived] = useState(false);
  const [optimistic, apply] = useOptimistic(entries, reduce);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ListEntry | null>(null);
  const [deleting, setDeleting] = useState<ListEntry | null>(null);

  const meta = LIST_META.find((m) => m.type === tab)!;
  const all = optimistic.filter((e) => e.list_type === tab).sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const visible = showArchived ? all : all.filter((e) => !e.archived);
  const archivedCount = all.filter((e) => e.archived).length;

  const run = (change: Change, action: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      apply(change);
      const res = await action();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
    });
  };

  const move = (entry: ListEntry, dir: -1 | 1) => {
    const ids = visible.map((e) => e.id);
    const i = ids.indexOf(entry.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    // keep hidden (archived) entries after their old neighbours
    const full = [...ids, ...all.filter((e) => !ids.includes(e.id)).map((e) => e.id)];
    run({ kind: "order", ids: full }, () => reorderListEntries(full));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      {/* Tabs: horizontal strip on small screens, vertical on desktop */}
      <div
        role="tablist"
        aria-label="Lists"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
      >
        {LIST_META.map((m) => {
          const active = m.type === tab;
          const count = optimistic.filter((e) => e.list_type === m.type && !e.archived).length;
          return (
            <button
              key={m.type}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => {
                setTab(m.type);
                setError(null);
              }}
              className={cn(
                "flex h-11 shrink-0 items-center justify-between gap-3 rounded-xl px-4 text-sm font-medium whitespace-nowrap transition-colors lg:h-10 lg:px-3",
                active ? "bg-primary-soft text-text ring-1 ring-primary/40" : "bg-surface text-muted ring-1 ring-border hover:text-text lg:bg-transparent lg:ring-0 lg:hover:bg-surface-2",
              )}
            >
              {m.label}
              <span className={cn("text-xs tabular-nums", active ? "text-primary" : "text-subtle")}>{count}</span>
            </button>
          );
        })}
      </div>

      <section className="min-w-0">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">{meta.label}</h2>
          {meta.hint && <p className="text-sm text-muted">{meta.hint}</p>}
        </div>

        <AddEntryForm
          key={tab}
          listType={tab}
          singular={meta.singular}
          onAdd={(name, extra) => {
            setError(null);
            startTransition(async () => {
              const res = await createListEntry(tab, name, extra);
              if (!res.ok) setError(res.error);
            });
          }}
        />

        <div className="mt-3">
          <FormMessage error={error} />
        </div>

        {visible.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-border-strong px-4 py-10 text-center text-sm text-muted">
            No {meta.label.toLowerCase()} yet. Add the first one above.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {visible.map((e, i) => (
              <li key={e.id} className={cn("flex items-center gap-2 py-2 pr-2 pl-3", e.archived && "opacity-60")}>
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => move(e, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${e.name} up`}
                    className="flex h-6 w-8 items-center justify-center rounded-md text-subtle hover:bg-surface-2 hover:text-text disabled:opacity-25"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(e, 1)}
                    disabled={i === visible.length - 1}
                    aria-label={`Move ${e.name} down`}
                    className="flex h-6 w-8 items-center justify-center rounded-md text-subtle hover:bg-surface-2 hover:text-text disabled:opacity-25"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                </div>
                {tab === "color" && (
                  <span
                    className="size-6 shrink-0 rounded-full ring-1 ring-border-strong"
                    style={{ background: e.swatch_hex ?? "repeating-conic-gradient(var(--surface-3) 0 25%, transparent 0 50%) 0 0/10px 10px" }}
                    aria-hidden
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {e.name}
                    {e.unit && <span className="ml-2 text-xs font-normal text-subtle">{e.unit}</span>}
                  </p>
                </div>
                {e.archived && <Badge>Archived</Badge>}
                <Button variant="ghost" size="icon" aria-label={`Edit ${e.name}`} onClick={() => setEditing(e)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={e.archived ? `Restore ${e.name}` : `Archive ${e.name}`}
                  title={e.archived ? "Restore" : "Archive (hide from pickers)"}
                  onClick={() =>
                    run({ kind: "patch", id: e.id, patch: { archived: !e.archived } }, () => updateListEntry(e.id, { archived: !e.archived }))
                  }
                >
                  {e.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
                </Button>
                {isAdmin && (
                  <Button variant="ghost" size="icon" aria-label={`Delete ${e.name}`} className="hover:text-danger" onClick={() => setDeleting(e)}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {archivedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowArchived((s) => !s)}
            className="mt-3 text-sm text-muted underline-offset-4 hover:text-text hover:underline"
          >
            {showArchived ? "Hide archived" : `Show ${archivedCount} archived`}
          </button>
        )}
      </section>

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${meta.singular}`}>
        {editing && (
          <EditEntryForm
            key={editing.id}
            entry={editing}
            onSave={(patch) => {
              const target = editing;
              setEditing(null);
              run({ kind: "patch", id: target.id, patch }, () => updateListEntry(target.id, patch));
            }}
          />
        )}
      </Dialog>

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete permanently?">
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              <span className="font-medium text-text">{deleting.name}</span> will be removed for good. If anything still uses it, the delete is
              blocked and you can archive it instead.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => {
                  const target = deleting;
                  setDeleting(null);
                  run({ kind: "remove", id: target.id }, () => deleteListEntry(target.id));
                }}
              >
                <Trash2 className="size-4" /> Delete
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function AddEntryForm({
  listType,
  singular,
  onAdd,
}: {
  listType: ListType;
  singular: string;
  onAdd: (name: string, extra: { swatch_hex?: string | null; unit?: string | null }) => void;
}) {
  const [name, setName] = useState("");
  const [swatch, setSwatch] = useState("#b14dff");
  const [useSwatch, setUseSwatch] = useState(false);
  const [unit, setUnit] = useState("in");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onAdd(name, { swatch_hex: listType === "color" && useSwatch ? swatch : null, unit: listType === "size_field" ? unit : null });
        setName("");
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <Input
        id={`add-${listType}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={`Add a ${singular}`}
        aria-label={`New ${singular} name`}
        className="min-w-0 flex-1 basis-48"
        autoComplete="off"
      />
      {listType === "color" && (
        <label className="flex h-12 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-sm text-muted sm:h-11">
          <input
            type="color"
            value={swatch}
            onChange={(e) => {
              setSwatch(e.target.value);
              setUseSwatch(true);
            }}
            className="size-7 cursor-pointer rounded-md border-0 bg-transparent p-0"
            aria-label="Swatch color"
          />
          Swatch
        </label>
      )}
      {listType === "size_field" && (
        <Input value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Unit" placeholder="Unit" className="w-20" />
      )}
      <Button type="submit" disabled={!name.trim()}>
        <Plus className="size-4" /> Add
      </Button>
    </form>
  );
}

function EditEntryForm({
  entry,
  onSave,
}: {
  entry: ListEntry;
  onSave: (patch: { name: string; swatch_hex?: string | null; unit?: string | null }) => void;
}) {
  const [name, setName] = useState(entry.name);
  const [swatch, setSwatch] = useState<string | null>(entry.swatch_hex);
  const [unit, setUnit] = useState(entry.unit ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onSave({
          name,
          ...(entry.list_type === "color" ? { swatch_hex: swatch } : {}),
          ...(entry.list_type === "size_field" ? { unit } : {}),
        });
      }}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <label htmlFor="entry-name" className="block text-sm font-medium">
          Name
        </label>
        <Input id="entry-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
        <p className="text-xs text-muted">Renaming updates every costume that uses it.</p>
      </div>
      {entry.list_type === "color" && (
        <div className="space-y-1.5">
          <span className="block text-sm font-medium">Swatch</span>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={swatch ?? "#b14dff"}
              onChange={(e) => setSwatch(e.target.value)}
              className="size-11 cursor-pointer rounded-xl border-0 bg-transparent p-0"
              aria-label="Swatch color"
            />
            <span className="font-mono text-sm text-muted">{swatch ?? "No swatch"}</span>
            {swatch && (
              <Button variant="ghost" size="sm" onClick={() => setSwatch(null)}>
                <X className="size-4" /> Remove
              </Button>
            )}
          </div>
        </div>
      )}
      {entry.list_type === "size_field" && (
        <div className="space-y-1.5">
          <label htmlFor="entry-unit" className="block text-sm font-medium">
            Unit
          </label>
          <Input id="entry-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="in" />
        </div>
      )}
      <Button type="submit" size="lg" className="w-full">
        <Check className="size-4" /> Save
      </Button>
    </form>
  );
}
