import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { RoadLine } from "@/components/layout/road-line";
import { RestaurantCard } from "@/components/catalog/restaurant-card";
import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/i18n/config";

export type Crumb = { label: string; href?: string };
export type LinkGroup = { title: string; links: { label: string; href: string; count: string }[] };
type Card = {
  slug: string;
  name: string;
  meta: string;
  href: string;
  cover: string;
  rating: string;
  details: string;
};

type ListingPageProps = {
  locale: Locale;
  crumbs: Crumb[];
  heading: string;
  intro: string;
  count: string;
  sampleLabel: string;
  restaurants: Card[];
  groups: LinkGroup[];
  jsonLd: object;
};

/** Shared layout for the area, cuisine and area × cuisine landing pages. */
export function ListingPage({
  locale,
  crumbs,
  heading,
  intro,
  count,
  sampleLabel,
  restaurants,
  groups,
  jsonLd,
}: ListingPageProps) {
  const Sep = locale === "ar" ? ChevronLeft : ChevronRight;
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <script
          type="application/ld+json"
          // Our own catalog data only, with "<" escaped.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <section className="relative overflow-hidden bg-violet text-butter">
          <RoadLine className="absolute inset-0 size-full opacity-35" />
          <div className="relative mx-auto flex max-w-[1240px] flex-col gap-4 px-6 pt-10 pb-14">
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1 text-sm text-on-dark-muted">
                {crumbs.map((c, i) => (
                  <li key={c.label} className="flex items-center gap-1">
                    {i > 0 ? <Sep aria-hidden="true" className="size-4" /> : null}
                    {c.href ? (
                      <Link href={c.href} className="underline-offset-4 hover:text-mint hover:underline">
                        {c.label}
                      </Link>
                    ) : (
                      <span aria-current="page" className="font-bold text-butter">
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-4xl leading-tight font-extrabold md:text-6xl">{heading}</h1>
              <Badge tone="pink" sticker tilt="right">
                {sampleLabel}
              </Badge>
            </div>
            <p className="max-w-2xl text-lg leading-relaxed text-on-dark-muted">{intro}</p>
          </div>
        </section>

        <div className="mx-auto flex max-w-[1240px] flex-col gap-12 px-6 py-10">
          <section aria-labelledby="listing-title" className="flex flex-col gap-4">
            <h2 id="listing-title" className="text-xl font-extrabold">
              {count}
            </h2>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {restaurants.map((r, i) => (
                <li key={r.slug}>
                  <RestaurantCard
                    name={r.name}
                    meta={r.meta}
                    coverPath={r.cover}
                    rating={r.rating}
                    details={r.details}
                    eager={i < 4}
                    href={r.href}
                    className="h-full transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                  />
                </li>
              ))}
            </ul>
          </section>

          {groups
            .filter((g) => g.links.length)
            .map((g) => (
              <section key={g.title} className="flex flex-col gap-3">
                <h2 className="text-xl font-extrabold">{g.title}</h2>
                <ul className="flex flex-wrap gap-2">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-card px-4 font-bold transition-colors hover:border-mint"
                      >
                        {l.label}
                        <span className="text-sm font-semibold text-muted">{l.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      </main>
    </>
  );
}
