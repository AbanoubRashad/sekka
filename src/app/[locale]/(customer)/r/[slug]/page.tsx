import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { RestaurantHero } from "@/components/restaurant/restaurant-hero";
import { RestaurantMenu } from "@/components/restaurant/restaurant-menu";
import { deliveryWindow, getCuisines, getRestaurantBySlug, getRestaurantSlugs } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";
import type { Locale } from "@/i18n/config";

export async function generateStaticParams() {
  return (await getRestaurantSlugs()).map((slug) => ({ slug }));
}

async function load(params: PageProps<"/[locale]/r/[slug]">["params"]) {
  const { slug } = await params;
  const [restaurant, locale, dict, cuisines] = await Promise.all([
    getRestaurantBySlug(slug),
    getLocale(),
    getDictionary(),
    getCuisines(),
  ]);
  if (!restaurant) notFound();
  const cuisine = cuisines.find((c) => c.slug === restaurant.cuisine)?.name[locale] ?? "";
  return { restaurant, locale, dict, cuisine };
}

/** "02:00" → "٢ ص" / "2 AM" */
function closingTime(hhmm: string, locale: Locale) {
  const [h] = hhmm.split(":").map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const night = h < 12;
  return locale === "ar"
    ? `${formatNumber(hour12, locale)} ${night ? "ص" : "م"}`
    : `${hour12} ${night ? "AM" : "PM"}`;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/r/[slug]">): Promise<Metadata> {
  const { restaurant, locale, cuisine } = await load(params);
  const name = restaurant.name[locale];
  const zone = restaurant.zone[locale];
  const description =
    locale === "ar"
      ? `اطلب من ${name} في ${zone}: ${cuisine}. شوف المنيو والأسعار وتابع طلبك لحد باب البيت مع سكة.`
      : `Order from ${name} in ${zone}: ${cuisine}. See the menu and prices and track your order to your door with Sekka.`;
  return {
    title: `${name} · ${zone}`,
    description,
    alternates: {
      canonical: `/${locale}/r/${restaurant.slug}`,
      languages: { ar: `/ar/r/${restaurant.slug}`, en: `/en/r/${restaurant.slug}` },
    },
    openGraph: { title: name, description, images: [restaurant.cover], type: "website" },
  };
}

export default function RestaurantPage({ params }: PageProps<"/[locale]/r/[slug]">) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Every slug is prerendered at build time; the boundary keeps client navigations instant. */}
        <Suspense fallback={<RestaurantSkeleton />}>
          <RestaurantContent params={params} />
        </Suspense>
      </main>
    </>
  );
}

function RestaurantSkeleton() {
  const block = "animate-pulse rounded-card bg-line/70 motion-reduce:animate-none";
  return (
    <div aria-hidden="true" className="mx-auto flex max-w-[1320px] flex-col gap-6 px-4 pt-4 md:px-6 md:pt-6">
      <div className={`${block} h-44 md:h-60`} />
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_340px]">
        <div className={`${block} hidden h-64 lg:block`} />
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={`${block} h-36`} />
          ))}
        </div>
        <div className={`${block} hidden h-80 lg:block`} />
      </div>
    </div>
  );
}

async function RestaurantContent({ params }: { params: PageProps<"/[locale]/r/[slug]">["params"] }) {
  const { restaurant, locale, dict, cuisine } = await load(params);
  const name = restaurant.name[locale];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name,
    image: restaurant.cover,
    servesCuisine: cuisine,
    address: { "@type": "PostalAddress", addressLocality: restaurant.zone[locale], addressCountry: "EG" },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: restaurant.rating,
      ratingCount: restaurant.ratingCount,
    },
    hasMenu: {
      "@type": "Menu",
      hasMenuSection: restaurant.menu.map((c) => ({
        "@type": "MenuSection",
        name: c.name[locale],
        hasMenuItem: c.items.map((i) => ({
          "@type": "MenuItem",
          name: i.name[locale],
          description: i.description[locale],
          offers: { "@type": "Offer", price: (i.price / 100).toFixed(2), priceCurrency: "EGP" },
        })),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // JSON.stringify output is safe here: it only contains our own catalog data, with "<" escaped.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <RestaurantHero
        locale={locale}
        t={dict.restaurant}
        name={name}
        meta={`${cuisine} · ${restaurant.zone[locale]}`}
        cover={restaurant.cover}
        openUntil={fill(dict.restaurant.openUntil, { time: closingTime(restaurant.hours.closes, locale) })}
        rating={restaurant.rating}
        ratingCount={restaurant.ratingCount}
        window={deliveryWindow(restaurant)}
        deliveryFee={restaurant.deliveryFee}
        minOrder={restaurant.minOrder}
      />
      <div className="h-6 md:h-8" />
      <RestaurantMenu
        locale={locale}
        t={{ restaurant: dict.restaurant, cart: dict.cart }}
        restaurant={{
          id: restaurant.id,
          slug: restaurant.slug,
          name: restaurant.name,
          deliveryFee: restaurant.deliveryFee,
          minOrder: restaurant.minOrder,
          menu: restaurant.menu,
        }}
      />
    </>
  );
}
