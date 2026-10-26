"use client";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const BUCKET = "menu-images";
const MAX_SIDE = 1200;

/**
 * Shrinks a photo to WebP (longest side 1200px) in the browser and uploads it to
 * `menu-images/{restaurantId}/…` as the signed-in owner (storage RLS checks ownership).
 * Returns the public URL to store in `menu_items.image_path`.
 */
export async function uploadMenuPhoto(file: File, restaurantId: string): Promise<string> {
  const blob = await toWebp(file);
  const path = `${restaurantId}/${crypto.randomUUID()}.webp`;
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: "image/webp",
    cacheControl: "31536000",
  });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

async function toWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas unavailable");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (!blob) throw new Error("could not encode the photo");
  return blob;
}
