"use client";

import { createContext, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { Check, ChevronDown, Loader2, Plus, Search, X } from "lucide-react";
import { createListEntry } from "@/app/(app)/lists/actions";
import { Dialog } from "@/components/ui/dialog";
import { LIST_LABEL } from "@/lib/list-meta";
import type { ListEntry, ListType } from "@/lib/types";
import { cn } from "@/lib/utils";

type ListsContextValue = { entries: ListEntry[]; addEntry: (entry: ListEntry) => void };
const ListsContext = createContext<ListsContextValue | null>(null);

/** Holds every list entry for the pickers below it, plus entries added inline. */
export function ListsProvider({ initial, children }: { initial: ListEntry[]; children: ReactNode }) {
  const [added, setAdded] = useState<ListEntry[]>([]);
  const value = useMemo(
    () => ({
      entries: [...initial, ...added.filter((a) => !initial.some((i) => i.id === a.id))],
      addEntry: (entry: ListEntry) => setAdded((prev) => [...prev, entry]),
    }),
    [initial, added],
  );
  return <ListsContext value={value}>{children}</ListsContext>;
}

export function useLists() {
  const ctx = useContext(ListsContext);
  if (!ctx) throw new Error("useLists must be used inside ListsProvider");
  return ctx;
}

export function useListMap() {
  const { entries } = useLists();
  return useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
}

export function Swatch({ hex, className }: { hex: string | null; className?: string }) {
  if (!hex) return null;
  return <span className={cn("inline-block size-3.5 shrink-0 rounded-full ring-1 ring-border-strong", className)} style={{ background: hex }} aria-hidden />;
}

type Common = {
  listType: ListType;
  label: string;
  id: string;
  placeholder?: string;
  /** Hide ids from the options (e.g. sizes already used by other rows). */
  exclude?: string[];
  allowCreate?: boolean;
  compact?: boolean;
};
type Single = Common & { multiple?: false; value: string | null; onChange: (value: string | null) => void };
type Multi = Common & { multiple: true; value: string[]; onChange: (value: string[]) => void };

/**
 * Fast picker for a Manage Lists field. Opens a searchable sheet, and lets you
 * add a new entry on the spot when nothing matches.
 */
export function ListPicker(props: Single | Multi) {
  const { listType, label, id, placeholder = "Choose", exclude = [], allowCreate = true, compact } = props;
  const { entries, addEntry } = useLists();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selectedIds = props.multiple ? props.value : props.value ? [props.value] : [];
  const all = entries
    .filter((e) => e.list_type === listType)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const selected = selectedIds.map((sid) => all.find((e) => e.id === sid)).filter((e): e is ListEntry => Boolean(e));
  const q = query.trim().toLowerCase();
  const options = all.filter(
    (e) => (!e.archived || selectedIds.includes(e.id)) && !exclude.includes(e.id) && (!q || e.name.toLowerCase().includes(q)),
  );
  const exact = all.some((e) => e.name.toLowerCase() === q);

  const close = () => {
    setOpen(false);
    setQuery("");
    setError(null);
  };

  const pick = (entryId: string) => {
    if (props.multiple) {
      props.onChange(props.value.includes(entryId) ? props.value.filter((v) => v !== entryId) : [...props.value, entryId]);
    } else {
      props.onChange(props.value === entryId ? null : entryId);
      close();
    }
  };

  const create = () => {
    setError(null);
    startTransition(async () => {
      const res = await createListEntry(listType, query);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      addEntry(res.data);
      if (props.multiple) props.onChange([...props.value, res.data.id]);
      else {
        props.onChange(res.data.id);
        close();
      }
      setQuery("");
    });
  };

  return (
    <>
      <button
        type="button"
        id={id}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${label}: ${selected.length ? selected.map((s) => s.name).join(", ") : "none selected"}`}
        className={cn(
          "flex w-full items-center gap-2 rounded-xl border border-border bg-surface-2 px-3.5 text-left transition-colors hover:border-border-strong focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          compact ? "min-h-11 py-1.5 text-sm" : "min-h-12 py-2 text-base sm:min-h-11 sm:text-sm",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {selected.length === 0 && <span className="text-subtle">{placeholder}</span>}
          {props.multiple
            ? selected.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-0.5 text-sm">
                  <Swatch hex={s.swatch_hex} />
                  {s.name}
                </span>
              ))
            : selected[0] && (
                <span className="flex min-w-0 items-center gap-2">
                  <Swatch hex={selected[0].swatch_hex} />
                  <span className="truncate">{selected[0].name}</span>
                </span>
              )}
        </span>
        <ChevronDown className="size-4 shrink-0 text-subtle" />
      </button>

      <Dialog open={open} onClose={close} title={label}>
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (options.length === 1) pick(options[0].id);
                  else if (allowCreate && q && !exact) create();
                }
              }}
              placeholder={allowCreate ? "Search or add new" : "Search"}
              aria-label={`Search ${LIST_LABEL[listType].label}`}
              autoFocus
              className="h-12 w-full rounded-xl border border-border bg-surface-2 pr-3 pl-10 text-base placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>
          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
          <ul className="-mx-2 max-h-[45dvh] space-y-0.5 overflow-y-auto">
            {options.map((e) => {
              const on = selectedIds.includes(e.id);
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => pick(e.id)}
                    aria-pressed={on}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface-2",
                      on && "bg-primary-soft",
                    )}
                  >
                    <Swatch hex={e.swatch_hex} className="size-5" />
                    <span className="flex-1">{e.name}</span>
                    {e.archived && <span className="text-xs text-subtle">Archived</span>}
                    {on && <Check className="size-5 text-primary" />}
                  </button>
                </li>
              );
            })}
            {options.length === 0 && !q && <li className="px-3 py-6 text-center text-sm text-muted">Nothing here yet. Type to add one.</li>}
          </ul>
          {allowCreate && q && !exact && (
            <button
              type="button"
              onClick={create}
              disabled={pending}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-dashed border-primary/50 px-3 text-left text-primary transition-colors hover:bg-primary-soft"
            >
              {pending ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
              <span>
                Add “{query.trim()}” to {LIST_LABEL[listType].label}
              </span>
            </button>
          )}
          <div className="flex gap-2 pt-1">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (props.multiple) props.onChange([]);
                  else props.onChange(null);
                  if (!props.multiple) close();
                }}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-surface-2 text-sm font-medium text-muted ring-1 ring-border hover:text-text"
              >
                <X className="size-4" /> Clear
              </button>
            )}
            {props.multiple && (
              <button
                type="button"
                onClick={close}
                className="flex h-11 flex-1 items-center justify-center rounded-xl bg-primary text-sm font-medium text-on-primary hover:bg-primary-strong"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
