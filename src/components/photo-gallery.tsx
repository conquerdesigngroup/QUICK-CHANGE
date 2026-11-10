"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Camera, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { deletePhoto, setCoverPhoto } from "@/app/(app)/inventory/actions";
import { Dialog } from "@/components/ui/dialog";
import { uploadPhoto, type PhotoOwner } from "@/lib/photo-upload";
import type { PhotoView } from "@/lib/types";
import { cn } from "@/lib/utils";

/* eslint-disable @next/next/no-img-element -- photos are private signed URLs, resized on upload */

function useUploader(ownerType: PhotoOwner, ownerId: string, existing: number) {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    try {
      for (const [i, file] of list.entries()) {
        setProgress(list.length > 1 ? `Uploading ${i + 1} of ${list.length}` : "Uploading");
        await uploadPhoto(ownerType, ownerId, file, { isCover: existing === 0 && i === 0, sortOrder: existing + i });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setProgress(null);
      router.refresh();
    }
  };
  return { upload, progress, error };
}

function PhotoActions({ photo, onDone }: { photo: PhotoView; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Something went wrong.");
      else onDone();
    });
  return (
    <div className="space-y-2">
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {photo.is_cover ? (
          <span className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-soft px-3 text-sm font-medium text-primary">
            <Star className="size-4 fill-current" /> Cover photo
          </span>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => act(() => setCoverPhoto(photo.id))}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm font-medium ring-1 ring-border hover:bg-surface-3 disabled:opacity-50"
          >
            <Star className="size-4" /> Make cover
          </button>
        )}
        {confirm ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => act(() => deletePhoto(photo.id))}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-danger px-3 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Yes, delete photo
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-danger-soft px-3 text-sm font-medium text-danger ring-1 ring-danger/30"
          >
            <Trash2 className="size-4" /> Delete
          </button>
        )}
      </div>
    </div>
  );
}

function AddPhotoInput({ inputRef, onFiles }: { inputRef: React.RefObject<HTMLInputElement | null>; onFiles: (f: FileList | null) => void }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      multiple
      hidden
      onChange={(e) => {
        onFiles(e.target.files);
        e.target.value = "";
      }}
    />
  );
}

/** Large gallery for the top of a costume page. */
export function PhotoGallery({ ownerId, photos, title }: { ownerId: string; photos: PhotoView[]; title: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, progress, error } = useUploader("costume", ownerId, photos.length);
  const selected = photos.find((p) => p.id === selectedId) ?? photos[0];

  return (
    <div className="space-y-3">
      <AddPhotoInput inputRef={inputRef} onFiles={upload} />
      {selected ? (
        <div className="overflow-hidden rounded-3xl border border-border bg-surface">
          <img src={selected.url} alt={title} className="max-h-[70dvh] w-full bg-surface-2 object-contain" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border-strong bg-surface text-muted transition-colors hover:border-primary hover:text-text"
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            {progress ? <Loader2 className="size-7 animate-spin" /> : <Camera className="size-7" />}
          </span>
          <span className="font-medium">{progress ?? "Add photos"}</span>
          <span className="text-sm">Take a photo or choose from your library</span>
        </button>
      )}

      {photos.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              aria-label={p.is_cover ? "Cover photo" : "Photo"}
              aria-pressed={selected?.id === p.id}
              className={cn(
                "relative size-20 shrink-0 overflow-hidden rounded-2xl ring-2 transition-all",
                selected?.id === p.id ? "ring-primary" : "ring-transparent hover:ring-border-strong",
              )}
            >
              <img src={p.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
              {p.is_cover && (
                <span className="absolute top-1 left-1 flex size-5 items-center justify-center rounded-full bg-primary text-white">
                  <Star className="size-3 fill-current" />
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={Boolean(progress)}
            aria-label="Add photos"
            className="flex size-20 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-border-strong text-xs text-muted hover:border-primary hover:text-text"
          >
            {progress ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
            {progress ? "Uploading" : "Add"}
          </button>
        </div>
      )}
      {progress && photos.length > 0 && <p className="text-sm text-muted">{progress}…</p>}
      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {selected && <PhotoActions key={selected.id} photo={selected} onDone={() => setSelectedId(null)} />}
    </div>
  );
}

/** Compact thumbnail row for a costume piece. */
export function PhotoStrip({ ownerId, photos, label }: { ownerId: string; photos: PhotoView[]; label: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, progress, error } = useUploader("piece", ownerId, photos.length);
  const open = photos.find((p) => p.id === openId);

  return (
    <div>
      <AddPhotoInput inputRef={inputRef} onFiles={upload} />
      <div className="flex gap-2 overflow-x-auto">
        {photos.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOpenId(p.id)}
            aria-label={`View ${label} photo`}
            className="size-16 shrink-0 overflow-hidden rounded-xl ring-1 ring-border hover:ring-primary"
          >
            <img src={p.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
          </button>
        ))}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={Boolean(progress)}
          aria-label={`Add photo of ${label}`}
          className="flex size-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-border-strong text-[11px] text-muted hover:border-primary hover:text-text"
        >
          {progress ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
          Photo
        </button>
      </div>
      {error && <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <Dialog open={Boolean(open)} onClose={() => setOpenId(null)} title={label}>
        {open && (
          <div className="space-y-3">
            <img src={open.url} alt={label} className="max-h-[55dvh] w-full rounded-2xl bg-surface-2 object-contain" />
            <PhotoActions photo={open} onDone={() => setOpenId(null)} />
          </div>
        )}
      </Dialog>
    </div>
  );
}
