import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getCuisines, getRestaurantSlugs, getZoneCuisinePairs, getZones } from "@/lib/catalog";
import { listingPath } from "@/lib/listing";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Public, indexable pages in both languages, each with its hreflang alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [zones, cuisines, pairs, slugs] = await Promise.all([
    getZones(),
    getCuisines(),
    getZoneCuisinePairs(),
    getRestaurantSlugs(),
  ]);
  const paths: { path: string; priority: number }[] = [
    { path: "", priority: 1 },
    ...zones.map((z) => ({ path: listingPath({ zone: z.slug }), priority: 0.8 })),
    ...cuisines.map((c) => ({ path: listingPath({ cuisine: c.slug }), priority: 0.8 })),
    ...pairs.map((p) => ({ path: listingPath(p), priority: 0.6 })),
    ...slugs.map((s) => ({ path: `/r/${s}`, priority: 0.7 })),
  ];
  return paths.flatMap(({ path, priority }) =>
    locales.map((locale) => ({
      url: `${site}/${locale}${path}`,
      changeFrequency: "daily" as const,
      priority,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}${path}`])) },
    })),
  );
}
