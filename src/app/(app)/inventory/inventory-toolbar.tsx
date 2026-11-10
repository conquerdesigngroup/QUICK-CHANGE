"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronDown, LayoutGrid, List, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Swatch } from "@/components/list-picker";
import { Dialog } from "@/components/ui/dialog";
import type { ListEntry, ListType } from "@/lib/types";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; swatch?: string | null };

const STATUS_OPTIONS: Option[] = [
  { value: "available", label: "Available" },
  { value: "partially_checked_out", label: "Partially checked out" },
  { value: "checked_out", label: "Checked out" },
];

const SORTS: Option[] = [
  { value: "updated", label: "Recently updated" },
  { value: "title", label: "Title" },
  { value: "show", label: "Show" },
];

/** List-backed filters: URL key, label, list type, and whether several can be picked. */
const LIST_FILTERS: { key: string; label: string; list: ListType; multiple?: boolean; quick?: boolean }[] = [
  { key: "cat", label: "Category", list: "category", quick: true },
  { key: "style", label: "Style", list: "style", quick: true },
  { key: "tag", label: "Tags", list: "tag", multiple: true, quick: true },
  { key: "char", label: "Character", list: "character" },
  { key: "color", label: "Color", list: "color" },
  { key: "material", label: "Material", list: "material" },
  { key: "size", label: "Size", list: "size" },
  { key: "loc", label: "Location", list: "location" },
];

export function InventoryToolbar({ lists, shows, total }: { lists: ListEntry[]; shows: string[]; total: number | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(params.get("q") ?? "");
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const onSearch = (value: string) => {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: value.trim() || null }), 250);
  };

  const optionsFor = (list: ListType): Option[] =>
    lists
      .filter((l) => l.list_type === list && !l.archived)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
      .map((l) => ({ value: l.id, label: l.name, swatch: l.swatch_hex }));

  const filters = [
    ...LIST_FILTERS.map((f) => ({ ...f, options: optionsFor(f.list) })),
    { key: "status", label: "Status", options: STATUS_OPTIONS, multiple: false, quick: false },
    { key: "show", label: "Show", options: shows.map((s) => ({ value: s, label: s })), multiple: false, quick: false },
  ];
  const valuesOf = (key: string) => (params.get(key) ?? "").split(",").filter(Boolean);
  const labelOf = (key: string, value: string) => filters.find((f) => f.key === key)?.options.find((o) => o.value === value)?.label ?? value;

  const active = filters.flatMap((f) => valuesOf(f.key).map((v) => ({ key: f.key, value: v, label: labelOf(f.key, v), group: f.label })));
  const moreCount = active.filter((a) => !filters.find((f) => f.key === a.key)?.quick).length + (params.get("archived") ? 1 : 0);
  const view = params.get("view") === "list" ? "list" : "grid";
  const sort = params.get("sort") ?? "updated";
  const current = filters.find((f) => f.key === openFilter);

  const toggle = (key: string, value: string, multiple?: boolean) => {
    const cur = valuesOf(key);
    if (multiple) {
      const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
      update({ [key]: next.join(",") || null });
    } else {
      update({ [key]: cur[0] === value ? null : value });
      setOpenFilter(null);
    }
  };

  return (
    <div className="mb-5 space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          {pending ? (
            <Loader2 className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 animate-spin text-primary" />
          ) : (
            <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-subtle" />
          )}
          <input
            id="inventory-search"
            type="search"
            value={text}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search costumes, pieces, shows, colors…"
            aria-label="Search inventory"
            enterKeyHint="search"
            className="h-12 w-full rounded-2xl border border-border bg-surface pr-10 pl-12 text-base placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-ring focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button type="button" onClick={() => onSearch("")} aria-label="Clear search" className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-surface-2 hover:text-text">
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="hidden rounded-2xl border border-border bg-surface p-1 sm:flex" role="group" aria-label="View">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => update({ view: v === "grid" ? null : "list" })}
              aria-pressed={view === v}
              aria-label={v === "grid" ? "Grid view" : "List view"}
              className={cn("flex size-10 items-center justify-center rounded-xl transition-colors", view === v ? "bg-primary-soft text-primary" : "text-subtle hover:text-text")}
            >
              {v === "grid" ? <LayoutGrid className="size-5" /> : <List className="size-5" />}
            </button>
          ))}
        </div>
      </div>

      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {filters
          .filter((f) => f.quick)
          .map((f) => {
            const vals = valuesOf(f.key);
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setOpenFilter(f.key)}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap ring-1 transition-colors",
                  vals.length ? "bg-primary-soft text-text ring-primary/50" : "bg-surface text-muted ring-border hover:text-text",
                )}
              >
                {vals.length === 0 ? f.label : vals.length === 1 ? labelOf(f.key, vals[0]) : `${f.label} · ${vals.length}`}
                <ChevronDown className="size-4 opacity-60" />
              </button>
            );
          })}
        <button
          type="button"
          onClick={() => setSheet(true)}
          className={cn(
            "flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap ring-1 transition-colors",
            moreCount ? "bg-primary-soft text-text ring-primary/50" : "bg-surface text-muted ring-border hover:text-text",
          )}
        >
          <SlidersHorizontal className="size-4" /> Filters{moreCount ? ` · ${moreCount}` : ""}
        </button>
        <div className="flex-1" />
        <label className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-surface pr-2 pl-4 text-sm text-muted ring-1 ring-border">
          <span className="hidden sm:inline">Sort</span>
          <select value={sort} onChange={(e) => update({ sort: e.target.value === "updated" ? null : e.target.value })} aria-label="Sort by" className="h-9 bg-transparent pr-1 font-medium text-text focus:outline-none">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => update({ view: view === "grid" ? "list" : null })}
          aria-label={view === "grid" ? "Switch to list view" : "Switch to grid view"}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-muted ring-1 ring-border sm:hidden"
        >
          {view === "grid" ? <List className="size-5" /> : <LayoutGrid className="size-5" />}
        </button>
      </div>

      {(active.length > 0 || params.get("archived")) && (
        <div className="flex flex-wrap items-center gap-2">
          {active.map((a) => (
            <button
              key={`${a.key}-${a.value}`}
              type="button"
              onClick={() => update({ [a.key]: valuesOf(a.key).filter((v) => v !== a.value).join(",") || null })}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-3 pr-2 pl-3 text-sm hover:bg-surface-2"
              aria-label={`Remove filter ${a.group}: ${a.label}`}
            >
              <span className="text-subtle">{a.group}:</span> {a.label}
              <X className="size-3.5 text-subtle" />
            </button>
          ))}
          {params.get("archived") && (
            <button type="button" onClick={() => update({ archived: null })} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-3 pr-2 pl-3 text-sm hover:bg-surface-2">
              Archived only <X className="size-3.5 text-subtle" />
            </button>
          )}
          <button
            type="button"
            onClick={() => update(Object.fromEntries([...filters.map((f) => [f.key, null]), ["archived", null]]))}
            className="text-sm text-muted underline-offset-4 hover:text-text hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      {total !== null && (
        <p className="text-sm text-muted" aria-live="polite">
          {total} {total === 1 ? "costume" : "costumes"}
        </p>
      )}

      {/* One filter */}
      <Dialog open={Boolean(current)} onClose={() => setOpenFilter(null)} title={current?.label ?? ""}>
        {current && (
          <OptionList options={current.options} selected={valuesOf(current.key)} onPick={(v) => toggle(current.key, v, current.multiple)} multiple={current.multiple} onDone={() => setOpenFilter(null)} />
        )}
      </Dialog>

      {/* All other filters */}
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filters">
        <div className="space-y-2">
          {filters
            .filter((f) => !f.quick)
            .map((f) => {
              const vals = valuesOf(f.key);
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => {
                    setSheet(false);
                    setOpenFilter(f.key);
                  }}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 text-left hover:bg-surface-3"
                >
                  <span className="font-medium">{f.label}</span>
                  <span className={cn("flex items-center gap-1 text-sm", vals.length ? "text-primary" : "text-subtle")}>
                    {vals.length ? vals.map((v) => labelOf(f.key, v)).join(", ") : "Any"}
                    <ChevronDown className="size-4 -rotate-90" />
                  </span>
                </button>
              );
            })}
          <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-surface-2 px-4">
            <span className="font-medium">Show archived costumes</span>
            <input
              type="checkbox"
              checked={Boolean(params.get("archived"))}
              onChange={(e) => update({ archived: e.target.checked ? "1" : null })}
              className="size-5 accent-[var(--primary)]"
            />
          </label>
        </div>
      </Dialog>
    </div>
  );
}

function OptionList({
  options,
  selected,
  onPick,
  multiple,
  onDone,
}: {
  options: Option[];
  selected: string[];
  onPick: (value: string) => void;
  multiple?: boolean;
  onDone: () => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  return (
    <div className="space-y-3">
      {options.length > 8 && (
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          aria-label="Search options"
          className="h-11 w-full rounded-xl border border-border bg-surface-2 px-3.5 text-base placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-ring focus:outline-none"
        />
      )}
      {options.length === 0 && <p className="py-6 text-center text-sm text-muted">Nothing to filter by yet.</p>}
      <ul className="-mx-2 max-h-[50dvh] space-y-0.5 overflow-y-auto">
        {shown.map((o) => {
          const on = selected.includes(o.value);
          return (
            <li key={o.value}>
              <button
                type="button"
                onClick={() => onPick(o.value)}
                aria-pressed={on}
                className={cn("flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-surface-2", on && "bg-primary-soft")}
              >
                <Swatch hex={o.swatch ?? null} className="size-5" />
                <span className="flex-1">{o.label}</span>
                {on && <Check className="size-5 text-primary" />}
              </button>
            </li>
          );
        })}
      </ul>
      {multiple && (
        <button type="button" onClick={onDone} className="flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-medium text-on-primary hover:bg-primary-strong">
          Done
        </button>
      )}
    </div>
  );
}
