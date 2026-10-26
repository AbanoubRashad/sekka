import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getCuisines, getRestaurants, getRestaurantsWhere, getZones, toCard } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";
import type { Crumb, LinkGroup } from "@/components/catalog/listing-page";

type Filter = { zone?: string; cuisine?: string };

/** Path of a landing page, without the locale. */
export function listingPath({ zone, cuisine }: Filter) {
  if (zone && cuisine) return `/area/${zone}/${cuisine}`;
  if (zone) return `/area/${zone}`;
  return `/cuisine/${cuisine}`;
}

/**
 * Everything the area / cuisine / area × cuisine pages need: copy, cards,
 * cross links and JSON-LD. Unknown slugs or empty combinations are 404s.
 */
export async function loadListing(filter: Filter) {
  const [locale, dict, zones, cuisines, all] = await Promise.all([
    getLocale(),
    getDictionary(),
    getZones(),
    getCuisines(),
    getRestaurants(),
  ]);
  const t = dict.seo;
  const zone = filter.zone ? zones.find((z) => z.slug === filter.zone) : undefined;
  const cuisine = filter.cuisine ? cuisines.find((c) => c.slug === filter.cuisine) : undefined;
  if ((filter.zone && !zone) || (filter.cuisine && !cuisine)) notFound();

  const restaurants = await getRestaurantsWhere(filter);
  if (!restaurants.length) notFound();

  const n = (v: number) => formatNumber(v, locale);
  const countLabel = (v: number) => (v === 1 ? t.restaurantsCountOne : fill(t.restaurantsCount, { n: n(v) }));
  const vars = {
    area: zone?.name[locale] ?? "",
    cuisine: cuisine?.name[locale] ?? "",
    count: countLabel(restaurants.length),
    cuisines: new Intl.ListFormat(locale === "ar" ? "ar-EG" : "en", { type: "conjunction" }).format(
      [...new Set(restaurants.map((r) => r.cuisine))].map(
        (slug) => cuisines.find((c) => c.slug === slug)?.name[locale] ?? slug,
      ),
    ),
  };
  const kind = zone && cuisine ? "combo" : zone ? "area" : "cuisine";
  const title = fill(t[`${kind}Title`], vars);
  const heading = fill(t[`${kind}Heading`], vars);
  const description = fill(t[`${kind}Description`], vars);
  const path = listingPath(filter);
  const href = (f: Filter) => `/${locale}${listingPath(f)}`;
  const countOf = (f: Filter) =>
    all.filter((r) => (!f.zone || r.zone.slug === f.zone) && (!f.cuisine || r.cuisine === f.cuisine)).length;

  const crumbs: Crumb[] = [{ label: t.home, href: `/${locale}` }];
  if (zone) crumbs.push({ label: zone.name[locale], href: cuisine ? href({ zone: zone.slug }) : undefined });
  if (cuisine) crumbs.push({ label: cuisine.name[locale] });

  const groups: LinkGroup[] = [];
  if (zone) {
    groups.push({
      title: fill(t.cuisinesHere, vars),
      links: cuisines
        .filter((c) => c.slug !== cuisine?.slug && countOf({ zone: zone.slug, cuisine: c.slug }) > 0)
        .map((c) => ({
          label: c.name[locale],
          href: href({ zone: zone.slug, cuisine: c.slug }),
          count: countLabel(countOf({ zone: zone.slug, cuisine: c.slug })),
        })),
    });
  }
  if (cuisine) {
    groups.push({
      title: fill(t.areasForCuisine, vars),
      links: zones
        .filter((z) => z.slug !== zone?.slug && countOf({ zone: z.slug, cuisine: cuisine.slug }) > 0)
        .map((z) => ({
          label: z.name[locale],
          href: href({ zone: z.slug, cuisine: cuisine.slug }),
          count: countLabel(countOf({ zone: z.slug, cuisine: cuisine.slug })),
        })),
    });
  }
  groups.push({
    title: zone ? t.otherAreas : t.areas,
    links: zones
      .filter((z) => z.slug !== zone?.slug)
      .map((z) => ({
        label: z.name[locale],
        href: href({ zone: z.slug }),
        count: countLabel(countOf({ zone: z.slug })),
      })),
  });
  if (!zone) {
    groups.push({
      title: t.cuisines,
      links: cuisines
        .filter((c) => c.slug !== cuisine?.slug)
        .map((c) => ({
          label: c.name[locale],
          href: href({ cuisine: c.slug }),
          count: countLabel(countOf({ cuisine: c.slug })),
        })),
    });
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: c.label,
          item: `${site}${c.href ?? `/${locale}${path}`}`,
        })),
      },
      {
        "@type": "ItemList",
        name: heading,
        itemListElement: restaurants.map((r, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${site}/${locale}/r/${r.slug}`,
          name: r.name[locale],
        })),
      },
    ],
  };

  const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: `/${locale}${path}`, languages: { ar: `/ar${path}`, en: `/en${path}` } },
    openGraph: { title, description, images: [restaurants[0].cover], type: "website" },
  };

  return {
    metadata,
    props: {
      locale,
      crumbs,
      heading,
      intro: description,
      count: countLabel(restaurants.length),
      sampleLabel: dict.home.sampleData,
      restaurants: restaurants.map((r) => toCard(r, locale, dict)),
      groups,
      jsonLd,
    },
  };
}
