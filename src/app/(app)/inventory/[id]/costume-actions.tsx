"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, ArrowLeftRight, Copy, Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormMessage } from "@/components/ui/field";
import { deleteCostume, duplicateCostume, setCostumeArchived } from "../actions";

export function CostumeActions({ id, title, archived, isAdmin }: { id: string; title: string; archived: boolean; isAdmin: boolean }) {
  const [menu, setMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, close = true) =>
    startTransition(async () => {
      setError(null);
      const res = await fn();
      if (res && !res.ok) setError(res.error ?? "Something went wrong.");
      else if (close) setMenu(false);
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {!archived && (
          <Link href={`/checkout/new?costume=${id}`} className={buttonClasses("primary", "md")}>
            <ArrowLeftRight className="size-4" /> Check out
          </Link>
        )}
        <Link href={`/inventory/${id}/edit`} className={buttonClasses("secondary", "md")}>
          <Pencil className="size-4" /> Edit
        </Link>
        <Button variant="secondary" size="icon" aria-label="More actions" onClick={() => setMenu(true)}>
          <MoreHorizontal className="size-5" />
        </Button>
      </div>

      <Dialog open={menu} onClose={() => { setMenu(false); setConfirmDelete(false); setError(null); }} title={title}>
        <div className="space-y-2">
          <FormMessage error={error} />
          <button type="button" disabled={pending} onClick={() => run(() => duplicateCostume(id))} className="flex min-h-13 w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-surface-2">
            {pending ? <Loader2 className="size-5 animate-spin text-muted" /> : <Copy className="size-5 text-muted" />}
            <span>
              <span className="block font-medium">Duplicate</span>
              <span className="block text-sm text-muted">Copies details, pieces, and sizes. Photos stay with the original.</span>
            </span>
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => setCostumeArchived(id, !archived))} className="flex min-h-13 w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-surface-2">
            {archived ? <ArchiveRestore className="size-5 text-muted" /> : <Archive className="size-5 text-muted" />}
            <span>
              <span className="block font-medium">{archived ? "Restore to inventory" : "Archive"}</span>
              <span className="block text-sm text-muted">{archived ? "Show it in the inventory again." : "Hide it from inventory without losing its history."}</span>
            </span>
          </button>
          {isAdmin &&
            (confirmDelete ? (
              <div className="space-y-3 rounded-xl bg-danger-soft p-3">
                <p className="text-sm">Delete “{title}” and its photos for good? This can&apos;t be undone.</p>
                <div className="flex gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                  <Button variant="danger" className="flex-1" disabled={pending} onClick={() => run(() => deleteCostume(id), false)}>
                    {pending && <Loader2 className="size-4 animate-spin" />} Delete
                  </Button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="flex min-h-13 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-danger hover:bg-danger-soft">
                <Trash2 className="size-5" />
                <span className="font-medium">Delete permanently</span>
              </button>
            ))}
        </div>
      </Dialog>
    </>
  );
}
