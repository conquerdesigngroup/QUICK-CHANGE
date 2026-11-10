"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, ChevronDown, Loader2, Minus, Plus, Ruler, Trash2, X } from "lucide-react";
import { ListPicker, ListsProvider, useLists } from "@/components/list-picker";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, inputClasses } from "@/components/ui/field";
import type { CostumeData } from "@/lib/costumes";
import { uploadPhoto } from "@/lib/photo-upload";
import type { ListEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { saveCostume, type CostumePayload } from "./actions";

/* eslint-disable @next/next/no-img-element -- local previews of files not yet uploaded */

type SizeDraft = { key: string; size_id: string | null; quantity: number; measurements: Record<string, string>; showMeasurements: boolean };
type PieceDraft = {
  key: string;
  id?: string;
  item_id: string | null;
  notes: string;
  color_ids: string[];
  material_ids: string[];
  sizes: SizeDraft[];
};
type Draft = {
  title: string;
  character_id: string | null;
  category_id: string | null;
  style_id: string | null;
  location_id: string | null;
  condition_id: string | null;
  tag_ids: string[];
  show_name: string;
  show_year: string;
  cost: string;
  notes: string;
  pieces: PieceDraft[];
};

let keySeq = 0;
const newKey = () => `k${++keySeq}`;

function toDraft(c?: CostumeData | null): Draft {
  return {
    title: c?.title ?? "",
    character_id: c?.character_id ?? null,
    category_id: c?.category_id ?? null,
    style_id: c?.style_id ?? null,
    location_id: c?.location_id ?? null,
    condition_id: c?.condition_id ?? null,
    tag_ids: c?.tag_ids ?? [],
    show_name: c?.show_name ?? "",
    show_year: c?.show_year ? String(c.show_year) : "",
    cost: c?.cost != null ? String(c.cost) : "",
    notes: c?.notes ?? "",
    // A new costume starts with one piece and one size row, measurements open, so sizing is right there.
    pieces: !c
      ? [{ key: newKey(), item_id: null, notes: "", color_ids: [], material_ids: [], sizes: [{ key: newKey(), size_id: null, quantity: 1, measurements: {}, showMeasurements: true }] }]
      : c.pieces.map((p) => ({
      key: newKey(),
      id: p.id,
      item_id: p.item_id,
      notes: p.notes ?? "",
      color_ids: p.color_ids,
      material_ids: p.material_ids,
      sizes: p.sizes.map((s) => ({
        key: newKey(),
        size_id: s.size_id,
        quantity: s.quantity,
        measurements: s.measurements,
        showMeasurements: Object.keys(s.measurements).length > 0,
      })),
    })),
  };
}

export function CostumeForm({
  costume,
  lists,
  shows,
}: {
  costume?: CostumeData | null;
  lists: ListEntry[];
  shows: { show_name: string; show_year: number | null }[];
}) {
  // A fresh form for every visit (push), while browser back/forward restores a draft in progress.
  const { bfcacheId } = useRouter();
  return (
    <ListsProvider initial={lists}>
      <CostumeFormInner key={bfcacheId} costume={costume} shows={shows} />
    </ListsProvider>
  );
}

function CostumeFormInner({ costume, shows }: { costume?: CostumeData | null; shows: { show_name: string; show_year: number | null }[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(costume));
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isNew = !costume;

  // When this page is hidden after a save, don't come back to a stuck "Saving" button.
  useLayoutEffect(() => () => setSaving(null), []);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setPiece = (key: string, patch: Partial<PieceDraft>) =>
    setDraft((d) => ({ ...d, pieces: d.pieces.map((p) => (p.key === key ? { ...p, ...patch } : p)) }));

  const addPiece = () =>
    setDraft((d) => ({
      ...d,
      pieces: [...d.pieces, { key: newKey(), item_id: null, notes: "", color_ids: [], material_ids: [], sizes: [{ key: newKey(), size_id: null, quantity: 1, measurements: {}, showMeasurements: true }] }],
    }));

  const movePiece = (index: number, dir: -1 | 1) =>
    setDraft((d) => {
      const pieces = [...d.pieces];
      const j = index + dir;
      if (j < 0 || j >= pieces.length) return d;
      [pieces[index], pieces[j]] = [pieces[j], pieces[index]];
      return { ...d, pieces };
    });

  const showNames = useMemo(() => [...new Set(shows.map((s) => s.show_name))], [shows]);

  const submit = async () => {
    setError(null);
    setSaving("Saving");
    const payload: CostumePayload = {
      id: costume?.id,
      title: draft.title,
      character_id: draft.character_id,
      category_id: draft.category_id,
      style_id: draft.style_id,
      location_id: draft.location_id,
      condition_id: draft.condition_id,
      show_name: draft.show_name,
      show_year: draft.show_year.trim(),
      cost: draft.cost.trim().replace(/^\$/, ""),
      notes: draft.notes,
      tag_ids: draft.tag_ids,
      pieces: draft.pieces
        .map((p) => ({
          id: p.id,
          item_id: p.item_id,
          notes: p.notes,
          color_ids: p.color_ids,
          material_ids: p.material_ids,
          // Untouched size rows (no size picked, nothing measured) are left out.
          sizes: p.sizes
            .filter((s) => s.size_id || Object.values(s.measurements).some((v) => v.trim()))
            .map((s) => ({ size_id: s.size_id, quantity: s.quantity, measurements: s.measurements })),
        }))
        // So is a starter piece nobody filled in.
        .filter((p) => p.id || p.item_id || p.notes.trim() || p.color_ids.length || p.material_ids.length || p.sizes.length),
    };
    const res = await saveCostume(payload);
    if (!res.ok) {
      setError(res.error);
      setSaving(null);
      return;
    }
    try {
      for (const [i, file] of files.entries()) {
        setSaving(`Uploading photo ${i + 1} of ${files.length}`);
        await uploadPhoto("costume", res.data.id, file, { isCover: i === 0, sortOrder: i });
      }
    } catch (e) {
      // The costume is saved; photos can be added from its page.
      console.error(e);
    }
    router.push(`/inventory/${res.data.id}`);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!saving) void submit();
      }}
      className="mx-auto max-w-3xl space-y-5 pb-24"
    >
      {isNew && <PendingPhotos files={files} onChange={setFiles} />}

      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Details</h2>
        <Field label="Title" htmlFor="title">
          <Input id="title" value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Sugar Plum Fairy" required autoFocus={isNew} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="category">
            <ListPicker id="category" label="Category" listType="category" value={draft.category_id} onChange={(v) => set("category_id", v)} />
          </Field>
          <Field label="Style" htmlFor="style">
            <ListPicker id="style" label="Style" listType="style" value={draft.style_id} onChange={(v) => set("style_id", v)} />
          </Field>
          <Field label="Character" htmlFor="character">
            <ListPicker id="character" label="Character" listType="character" value={draft.character_id} onChange={(v) => set("character_id", v)} />
          </Field>
          <Field label="Condition" htmlFor="condition">
            <ListPicker id="condition" label="Condition" listType="condition" value={draft.condition_id} onChange={(v) => set("condition_id", v)} />
          </Field>
        </div>
        <Field label="Tags and labels" htmlFor="tags">
          <ListPicker id="tags" label="Tags and labels" listType="tag" multiple value={draft.tag_ids} onChange={(v) => set("tag_ids", v)} placeholder="Add tags" />
        </Field>
      </Card>

      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Show and storage</h2>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Field label="Show" htmlFor="show_name">
            <Input id="show_name" list="show-names" value={draft.show_name} onChange={(e) => set("show_name", e.target.value)} placeholder="The Nutcracker" autoComplete="off" />
            <datalist id="show-names">
              {showNames.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Year" htmlFor="show_year">
            <Input id="show_year" value={draft.show_year} onChange={(e) => set("show_year", e.target.value)} inputMode="numeric" placeholder="2026" maxLength={4} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Field label="Storage location" htmlFor="location">
            <ListPicker id="location" label="Storage location" listType="location" value={draft.location_id} onChange={(v) => set("location_id", v)} placeholder="Bin or rack" />
          </Field>
          <Field label="Cost" htmlFor="cost">
            <Input id="cost" value={draft.cost} onChange={(e) => set("cost", e.target.value)} inputMode="decimal" placeholder="0.00" />
          </Field>
        </div>
        <Field label="Notes" htmlFor="notes">
          <textarea
            id="notes"
            value={draft.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            className={cn(inputClasses, "h-auto py-2.5 sm:h-auto")}
            placeholder="Alterations, repairs, anything worth remembering"
          />
        </Field>
      </Card>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="font-semibold">Pieces, sizes, and measurements</h2>
            <p className="text-sm text-muted">Each part of the costume, how many you have in each size, and the measurements for that size.</p>
          </div>
        </div>
        {draft.pieces.map((piece, i) => (
          <PieceEditor
            key={piece.key}
            index={i}
            count={draft.pieces.length}
            piece={piece}
            onChange={(patch) => setPiece(piece.key, patch)}
            onMove={(dir) => movePiece(i, dir)}
            onRemove={() => setDraft((d) => ({ ...d, pieces: d.pieces.filter((p) => p.key !== piece.key) }))}
          />
        ))}
        <button
          type="button"
          onClick={addPiece}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong text-sm font-medium text-muted transition-colors hover:border-primary hover:text-text"
        >
          <Plus className="size-5" /> Add a piece
        </button>
      </section>

      {/* Sticky save bar, clear of the mobile tab bar */}
      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
        <div className="space-y-2 rounded-2xl border border-border bg-surface/95 p-3 shadow-card backdrop-blur">
          <FormMessage error={error} />
          <div className="flex gap-2">
            <Link href={costume ? `/inventory/${costume.id}` : "/inventory"} className={buttonClasses("secondary", "lg", "flex-1 sm:flex-none")}>
              Cancel
            </Link>
            <Button type="submit" size="lg" className="flex-[2] sm:ml-auto sm:flex-none sm:px-8" disabled={Boolean(saving)}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              {saving ?? (isNew ? "Save costume" : "Save changes")}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function PendingPhotos({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs must be created and revoked alongside the file list
    setUrls(next);
    return () => next.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  return (
    <Card className="p-5 sm:p-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          onChange([...files, ...Array.from(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-semibold">Photos</h2>
        {files.length > 0 && <p className="text-xs text-muted">The first photo becomes the cover.</p>}
      </div>
      {files.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong py-8 text-muted transition-colors hover:border-primary hover:text-text"
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Camera className="size-6" />
          </span>
          <span className="font-medium">Add photos</span>
          <span className="text-sm">Take a photo or choose from your library</span>
        </button>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="relative size-24 shrink-0 overflow-hidden rounded-2xl ring-1 ring-border">
              {urls[i] && <img src={urls[i]} alt="" className="size-full object-cover" />}
              <button
                type="button"
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                aria-label={`Remove photo ${i + 1}`}
                className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Add more photos"
            className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border-strong text-xs text-muted hover:border-primary hover:text-text"
          >
            <Plus className="size-5" /> Add
          </button>
        </div>
      )}
    </Card>
  );
}

function PieceEditor({
  piece,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  piece: PieceDraft;
  index: number;
  count: number;
  onChange: (patch: Partial<PieceDraft>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const { entries } = useLists();
  const sizes = entries.filter((e) => e.list_type === "size" && !e.archived).sort((a, b) => a.sort_order - b.sort_order);
  const fields = entries.filter((e) => e.list_type === "size_field" && !e.archived).sort((a, b) => a.sort_order - b.sort_order);
  const itemName = entries.find((e) => e.id === piece.item_id)?.name;
  const total = piece.sizes.reduce((sum, s) => sum + (s.quantity || 0), 0);
  const pid = `piece-${piece.key}`;

  const setSize = (key: string, patch: Partial<SizeDraft>) =>
    onChange({ sizes: piece.sizes.map((s) => (s.key === key ? { ...s, ...patch } : s)) });

  const addSize = () => {
    const used = new Set(piece.sizes.map((s) => s.size_id));
    // Suggest the size after the last one used, else the first unused.
    const lastIdx = Math.max(-1, ...piece.sizes.map((s) => sizes.findIndex((z) => z.id === s.size_id)));
    const next = sizes.slice(lastIdx + 1).find((z) => !used.has(z.id)) ?? sizes.find((z) => !used.has(z.id));
    onChange({
      sizes: [...piece.sizes, { key: newKey(), size_id: next?.id ?? null, quantity: 1, measurements: {}, showMeasurements: piece.sizes.some((s) => s.showMeasurements) }],
    });
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-xs font-semibold text-primary">{index + 1}</span>
        <h3 className="min-w-0 flex-1 truncate font-medium">{itemName ?? "New piece"}</h3>
        {total > 0 && <span className="text-sm text-muted tabular-nums">{total} total</span>}
        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move piece up" className="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-surface-2 hover:text-text disabled:opacity-25">
          <ArrowUp className="size-4" />
        </button>
        <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label="Move piece down" className="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-surface-2 hover:text-text disabled:opacity-25">
          <ArrowDown className="size-4" />
        </button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${itemName ?? "piece"}`} className="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-danger-soft hover:text-danger">
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="space-y-4">
        <Field label="Item" htmlFor={`${pid}-item`}>
          <ListPicker id={`${pid}-item`} label="Item" listType="item" value={piece.item_id} onChange={(v) => onChange({ item_id: v })} placeholder="Tutu, bodice, headpiece" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Colors" htmlFor={`${pid}-colors`}>
            <ListPicker id={`${pid}-colors`} label="Colors" listType="color" multiple value={piece.color_ids} onChange={(v) => onChange({ color_ids: v })} placeholder="Add colors" />
          </Field>
          <Field label="Materials" htmlFor={`${pid}-materials`}>
            <ListPicker id={`${pid}-materials`} label="Materials" listType="material" multiple value={piece.material_ids} onChange={(v) => onChange({ material_ids: v })} placeholder="Add materials" />
          </Field>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium">Sizes, quantities, and measurements</span>
          {piece.sizes.map((s) => {
            const sizeName = sizes.find((z) => z.id === s.size_id)?.name ?? "size";
            return (
              <div key={s.key} className="rounded-xl bg-surface-2/60 p-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <ListPicker
                      id={`${pid}-size-${s.key}`}
                      label="Size"
                      listType="size"
                      compact
                      value={s.size_id}
                      exclude={piece.sizes.filter((o) => o.key !== s.key && o.size_id).map((o) => o.size_id!)}
                      onChange={(v) => setSize(s.key, { size_id: v })}
                      placeholder="Size"
                    />
                  </div>
                  <div className="flex items-center rounded-xl border border-border bg-surface">
                    <button type="button" onClick={() => setSize(s.key, { quantity: Math.max(0, s.quantity - 1) })} aria-label={`One fewer ${sizeName}`} className="flex size-11 items-center justify-center text-muted hover:text-text">
                      <Minus className="size-4" />
                    </button>
                    <input
                      value={s.quantity}
                      onChange={(e) => setSize(s.key, { quantity: Math.max(0, Math.min(9999, parseInt(e.target.value.replace(/\D/g, "") || "0", 10))) })}
                      inputMode="numeric"
                      aria-label={`Quantity of ${sizeName}`}
                      className="h-11 w-12 bg-transparent text-center text-base font-medium tabular-nums focus:outline-none"
                    />
                    <button type="button" onClick={() => setSize(s.key, { quantity: s.quantity + 1 })} aria-label={`One more ${sizeName}`} className="flex size-11 items-center justify-center text-muted hover:text-text">
                      <Plus className="size-4" />
                    </button>
                  </div>
                  {fields.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSize(s.key, { showMeasurements: !s.showMeasurements })}
                      aria-label={`Measurements for ${sizeName}`}
                      aria-expanded={s.showMeasurements}
                      title="Measurements"
                      className={cn(
                        "flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium ring-1 hover:bg-surface-3",
                        s.showMeasurements || Object.values(s.measurements).some(Boolean) ? "bg-primary-soft text-primary ring-primary/30" : "text-muted ring-border",
                      )}
                    >
                      <Ruler className="size-4" />
                      <span className="hidden sm:inline">Measurements</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onChange({ sizes: piece.sizes.filter((o) => o.key !== s.key) })}
                    aria-label={`Remove ${sizeName}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl text-subtle hover:bg-danger-soft hover:text-danger"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                {s.showMeasurements && (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {fields.map((f) => (
                      <label key={f.id} className="block">
                        <span className="mb-1 block text-xs text-muted">
                          {f.name}
                          {f.unit ? ` (${f.unit})` : ""}
                        </span>
                        <input
                          value={s.measurements[f.id] ?? ""}
                          onChange={(e) => setSize(s.key, { measurements: { ...s.measurements, [f.id]: e.target.value } })}
                          inputMode="decimal"
                          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:ring-2 focus:ring-ring focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" onClick={addSize} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-2 text-sm font-medium text-muted ring-1 ring-border hover:text-text">
            <Plus className="size-4" /> Add size
          </button>
        </div>

        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-sm text-muted hover:text-text">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            Piece notes{piece.notes ? " (1)" : ""}
          </summary>
          <textarea
            value={piece.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            rows={2}
            aria-label="Piece notes"
            className={cn(inputClasses, "mt-2 h-auto py-2.5 sm:h-auto")}
          />
        </details>
      </div>
    </Card>
  );
}
