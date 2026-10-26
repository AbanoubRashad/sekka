import type { Locale } from "@/i18n/config";

/**
 * Delivery zones as shown on the site. Mirrors `public.zones` in the seed
 * (rectangles, so a bounding box is the whole shape). The database stays the
 * source of truth for pricing and the zone check in `place_order`.
 */
export type Zone = {
  slug: string;
  name: Record<Locale, string>;
  /** [west, south, east, north] in degrees. */
  bbox: [number, number, number, number];
};

export const zones: Zone[] = [
  { slug: "october", name: { ar: "٦ أكتوبر", en: "6th of October" }, bbox: [30.9, 29.93, 31.0, 30.01] },
  {
    slug: "sheikh-zayed",
    name: { ar: "الشيخ زايد", en: "Sheikh Zayed" },
    bbox: [30.95, 30.01, 31.02, 30.08],
  },
  { slug: "mohandessin", name: { ar: "المهندسين", en: "Mohandessin" }, bbox: [31.19, 30.045, 31.215, 30.07] },
  { slug: "dokki", name: { ar: "الدقي", en: "Dokki" }, bbox: [31.2, 30.028, 31.228, 30.045] },
  { slug: "imbaba", name: { ar: "إمبابة", en: "Imbaba" }, bbox: [31.195, 30.07, 31.225, 30.095] },
];

export function zoneCenter(zone: Zone): { lat: number; lng: number } {
  const [w, s, e, n] = zone.bbox;
  return { lat: (s + n) / 2, lng: (w + e) / 2 };
}

/** The zone that contains a point, or null when we don't deliver there. */
export function zoneAt(lat: number, lng: number): Zone | null {
  return zones.find(({ bbox: [w, s, e, n] }) => lng >= w && lng <= e && lat >= s && lat <= n) ?? null;
}

/** Loose match for what people type: "اكتوبر", "6 october", "zayed"… */
export function matchZone(query: string): Zone | null {
  const norm = (v: string) =>
    v
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const q = norm(query);
  if (!q) return null;
  return (
    zones.find((z) =>
      [z.slug.replace("-", " "), norm(z.name.ar), norm(z.name.en)].some(
        (name) => name.includes(q) || q.includes(name.replace(/^(6 |ال)/, "")),
      ),
    ) ?? null
  );
}
