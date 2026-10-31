const BUCKET_URL =
  /^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/menu-images\/([0-9a-f-]{36}\/[A-Za-z0-9._-]+)$/;

/**
 * The object path (`{restaurant_id}/{file}`) of a photo stored in the `menu-images` bucket, or null
 * for anything else (bundled `/sample/...` photos are never deleted).
 */
export function menuPhotoObjectPath(url: string | null | undefined): string | null {
  return url ? (BUCKET_URL.exec(url)?.[1] ?? null) : null;
}
