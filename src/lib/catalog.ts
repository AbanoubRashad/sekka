import "server-only";
import { sampleCuisines, sampleRestaurants, type SampleRestaurant } from "@/lib/sample-catalog";
import { zones } from "@/lib/zones";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { formatEGP, formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";

/**
 * Catalog reads used by the customer pages.
 * For now they come from the static sample catalog; in the database step these
 * become Supabase queries (anon key, RLS) with the same return shapes.
 */
export type RestaurantDetail = SampleRestaurant;

export async function getCuisines() {
  return sampleCuisines;
}

export async function getRestaurants() {
  return sampleRestaurants;
}

export async function getRestaurantSlugs(): Promise<string[]> {
  return sampleRestaurants.map((r) => r.slug);
}

export async function getRestaurantBySlug(slug: string): Promise<RestaurantDetail | null> {
  return sampleRestaurants.find((r) => r.slug === slug) ?? null;
}

/** Zones that have at least one restaurant. */
export async function getZones() {
  return zones.filter((z) => sampleRestaurants.some((r) => r.zone.slug === z.slug));
}

export async function getRestaurantsWhere(filter: { zone?: string; cuisine?: string }) {
  return sampleRestaurants.filter(
    (r) => (!filter.zone || r.zone.slug === filter.zone) && (!filter.cuisine || r.cuisine === filter.cuisine),
  );
}

/** Every zone × cuisine pair with at least one restaurant (for SEO pages and the sitemap). */
export async function getZoneCuisinePairs(): Promise<{ zone: string; cuisine: string }[]> {
  const seen = new Set<string>();
  for (const r of sampleRestaurants) seen.add(`${r.zone.slug}|${r.cuisine}`);
  return [...seen].map((key) => {
    const [zone, cuisine] = key.split("|");
    return { zone, cuisine };
  });
}

/** Estimated delivery window in minutes: prep time + a typical ride. */
export function deliveryWindow(r: Pick<RestaurantDetail, "prepMinutes">): [number, number] {
  return [r.prepMinutes + 10, r.prepMinutes + 25];
}

/** Props for a `RestaurantCard` in listings. */
export function toCard(r: RestaurantDetail, locale: Locale, dict: Dictionary) {
  const cuisine = sampleCuisines.find((c) => c.slug === r.cuisine)?.name[locale] ?? "";
  const [min, max] = deliveryWindow(r);
  return {
    slug: r.slug,
    cuisine: r.cuisine,
    name: r.name[locale],
    meta: `${cuisine} · ${r.zone[locale]}`,
    href: `/${locale}/r/${r.slug}`,
    cover: r.cover,
    rating: formatNumber(r.rating, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    details: fill(dict.home.details, {
      min: formatNumber(min, locale),
      max: formatNumber(max, locale),
      fee: formatEGP(r.deliveryFee, locale),
    }),
  };
}
