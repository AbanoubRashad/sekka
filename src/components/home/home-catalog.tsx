"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { RestaurantCard } from "@/components/catalog/restaurant-card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type CatalogCuisine = { slug: string; name: string; image: string; href: string };
export type CatalogRestaurant = {
  slug: string;
  cuisine: string;
  name: string;
  meta: string;
  href: string;
  cover: string;
  rating: string;
  details: string;
};

type HomeCatalogProps = {
  cuisines: CatalogCuisine[];
  restaurants: CatalogRestaurant[];
  locale: string;
  /** `count` contains `{n}`, replaced with the number of restaurants shown. */
  labels: { cuisines: string; popular: string; all: string; sample: string; count: string; seeAll: string };
};

/** Cuisine picker + restaurant grid. Filtering happens on the client; data comes from the server. */
export function HomeCatalog({ cuisines, restaurants, locale, labels }: HomeCatalogProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const shown = selected ? restaurants.filter((r) => r.cuisine === selected) : restaurants;
  const selectedCuisine = cuisines.find((c) => c.slug === selected);
  const selectedName = selectedCuisine?.name;

  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-6 py-12">
      <section aria-labelledby="cuisines-title" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <h2 id="cuisines-title" className="text-2xl font-extrabold md:text-3xl">
            {labels.cuisines}
          </h2>
          <Badge tone="pink" sticker tilt="left">
            {labels.sample}
          </Badge>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="cuisines-title"
          className="-mx-6 flex snap-x gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none]"
        >
          <CuisineChip active={selected === null} label={labels.all} onSelect={() => setSelected(null)}>
            <UtensilsCrossed aria-hidden="true" className="size-8" />
          </CuisineChip>
          {cuisines.map((c) => (
            <CuisineChip
              key={c.slug}
              active={selected === c.slug}
              label={c.name}
              onSelect={() => setSelected(selected === c.slug ? null : c.slug)}
            >
              <Image src={c.image} alt="" fill sizes="80px" className="object-cover" />
            </CuisineChip>
          ))}
        </div>
      </section>

      <section id="restaurants" aria-labelledby="popular-title" className="flex scroll-mt-4 flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 id="popular-title" className="text-2xl font-extrabold md:text-3xl">
              {selectedName ?? labels.popular}
            </h2>
            {selectedCuisine ? (
              <Link
                href={selectedCuisine.href}
                className="font-bold text-violet underline decoration-mint decoration-2 underline-offset-4"
              >
                {labels.seeAll.replace("{cuisine}", selectedCuisine.name)}
              </Link>
            ) : null}
          </div>
          <p className="text-sm text-muted" aria-live="polite">
            {labels.count.replace(
              "{n}",
              new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(shown.length),
            )}
          </p>
        </div>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((r, i) => (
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
    </div>
  );
}

function CuisineChip({
  active,
  label,
  onSelect,
  children,
}: {
  active: boolean;
  label: string;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 text-sm font-bold"
    >
      <span
        className={cn(
          "relative flex size-20 items-center justify-center overflow-hidden rounded-full border-4 bg-mint-soft text-violet transition-colors",
          active ? "border-violet" : "border-transparent group-hover:border-mint",
        )}
      >
        {children}
      </span>
      <span className={cn("text-center leading-tight", active ? "text-violet" : "text-muted")}>{label}</span>
    </button>
  );
}
