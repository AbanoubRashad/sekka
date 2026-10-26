import "server-only";
import { cacheTag } from "next/cache";
import { createSupabasePublicClient } from "@/lib/supabase/public";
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

/**
 * One restaurant with its live menu. The menu, name, rating, prep time and minimum order
 * come from the database (so the partner's menu editor shows up here); zone, cuisine,
 * typical fee and hours still come from the sample catalog. Cached per slug and
 * expired by the partner's edits through `restaurantTag(slug)`.
 */
export async function getRestaurantBySlug(slug: string): Promise<RestaurantDetail | null> {
  "use cache";
  cacheTag(restaurantTag(slug));
  const sample = sampleRestaurants.find((r) => r.slug === slug) ?? null;
  if (!sample) return null;
  const live = await loadLiveRestaurant(slug);
  if (live === "unavailable") return sample;
  // RLS hides restaurants that aren't approved (pending or suspended by an admin)
  return live ? mergeLive(sample, live) : null;
}

export function restaurantTag(slug: string) {
  return `restaurant:${slug}`;
}

async function loadLiveRestaurant(slug: string) {
  const supabase = createSupabasePublicClient();
  if (!supabase) return "unavailable" as const;
  const { data, error } = await supabase
    .from("restaurants")
    .select(
      "id, name_ar, name_en, cover_path, rating_avg, rating_count, avg_prep_minutes, min_order, menu_categories(id, name_ar, name_en, sort, menu_items(id, name_ar, name_en, description_ar, description_en, price, image_path, is_popular, sort, created_at, option_groups(id, name_ar, name_en, min_select, max_select, options(id, name_ar, name_en, price_delta))))",
    )
    .eq("slug", slug)
    .maybeSingle();
  // A failed read keeps the page up with the sample menu rather than breaking it.
  return error ? ("unavailable" as const) : data;
}

type LiveRestaurant = Exclude<NonNullable<Awaited<ReturnType<typeof loadLiveRestaurant>>>, "unavailable">;

function mergeLive(sample: RestaurantDetail, live: LiveRestaurant): RestaurantDetail {
  const cover = live.cover_path ?? sample.cover;
  const bySort = <T extends { sort: number }>(a: T, b: T) => a.sort - b.sort;
  return {
    ...sample,
    name: { ar: live.name_ar, en: live.name_en },
    cover,
    rating: Number(live.rating_avg),
    ratingCount: live.rating_count,
    prepMinutes: live.avg_prep_minutes,
    minOrder: live.min_order,
    menu: [...live.menu_categories]
      .sort(bySort)
      .map((c) => ({
        id: c.id,
        name: { ar: c.name_ar, en: c.name_en },
        items: [...c.menu_items]
          .sort((a, b) => a.sort - b.sort || a.created_at.localeCompare(b.created_at))
          .map((i) => ({
            id: i.id,
            name: { ar: i.name_ar, en: i.name_en },
            description: { ar: i.description_ar ?? "", en: i.description_en ?? "" },
            price: i.price,
            popular: i.is_popular,
            image: i.image_path ?? cover,
            // no sort columns: required groups first, then cheapest option first
            optionGroups: [...i.option_groups]
              .sort((a, b) => b.min_select - a.min_select || a.name_en.localeCompare(b.name_en))
              .map((g) => ({
                id: g.id,
                name: { ar: g.name_ar, en: g.name_en },
                min: g.min_select,
                max: g.max_select,
                options: [...g.options]
                  .sort((a, b) => a.price_delta - b.price_delta || a.name_en.localeCompare(b.name_en))
                  .map((o) => ({
                    id: o.id,
                    name: { ar: o.name_ar, en: o.name_en },
                    priceDelta: o.price_delta,
                  })),
              })),
          })),
      }))
      .filter((c) => c.items.length > 0),
  };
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
