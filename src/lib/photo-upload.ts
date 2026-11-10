"use client";

import { createClient } from "@/lib/supabase/client";

export type PhotoOwner = "costume" | "piece" | "list_entry";

const FULL_MAX = 1800;
const THUMB_MAX = 520;

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Fallback for browsers that can't bitmap this format directly.
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function draw(source: ImageBitmap | HTMLImageElement, max: number, quality: number) {
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process the image.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return new Promise<{ blob: Blob; width: number; height: number }>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve({ blob, width, height }) : reject(new Error("Couldn't process the image."))), "image/jpeg", quality),
  );
}

/**
 * Resize + compress in the browser, upload the full image and a thumbnail to
 * the private "photos" bucket, then record the photo row.
 */
export async function uploadPhoto(ownerType: PhotoOwner, ownerId: string, file: File, opts: { isCover: boolean; sortOrder: number }) {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} isn't an image.`);
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    throw new Error(`Couldn't read ${file.name}. Try a JPG or PNG.`);
  }
  const [full, thumb] = await Promise.all([draw(source, FULL_MAX, 0.84), draw(source, THUMB_MAX, 0.8)]);
  if ("close" in source) source.close();

  const supabase = createClient();
  const key = crypto.randomUUID();
  const base = `${ownerType}s/${ownerId}/${key}`;
  const fullPath = `${base}.jpg`;
  const thumbPath = `${base}_thumb.jpg`;
  const bucket = supabase.storage.from("photos");

  const up1 = await bucket.upload(fullPath, full.blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (up1.error) throw new Error(up1.error.message);
  const up2 = await bucket.upload(thumbPath, thumb.blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (up2.error) throw new Error(up2.error.message);

  const { error } = await supabase.from("photos").insert({
    owner_type: ownerType,
    owner_id: ownerId,
    storage_path: fullPath,
    thumb_path: thumbPath,
    is_cover: opts.isCover,
    sort_order: opts.sortOrder,
    width: full.width,
    height: full.height,
  });
  if (error) {
    await bucket.remove([fullPath, thumbPath]);
    throw new Error(error.message);
  }
}
