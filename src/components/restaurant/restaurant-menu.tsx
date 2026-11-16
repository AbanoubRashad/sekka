import { getImageProps } from "next/image";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatEGP, formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";
import { MenuIsland } from "./menu-island";
import type { MenuContext, MenuItem, MenuRestaurant } from "./types";

type RestaurantMenuProps = MenuContext & { restaurant: MenuRestaurant };

const sectionId = (categoryId: string) => `cat-${categoryId}`;

/**
 * The menu is rendered here, on the server, as plain HTML: sections, dish
 * cards and photos need no JavaScript to show up. `MenuIsland` (client) wraps
 * it and handles taps, the cart, the dialogs and the live sold-out state.
 */
export function RestaurantMenu({ restaurant, locale, t }: RestaurantMenuProps) {
  const { menu, ...cartRestaurant } = restaurant;
  const items = Object.fromEntries(menu.flatMap((c) => c.items.map((item) => [item.id, item] as const)));
  const categories = menu.map((c) => ({
    sectionId: sectionId(c.id),
    name: c.name[locale],
    count: formatNumber(c.items.length, locale),
  }));

  return (
    <MenuIsland restaurant={cartRestaurant} items={items} categories={categories} locale={locale} t={t}>
      {menu.map((c) => (
        <section
          key={c.id}
          id={sectionId(c.id)}
          aria-labelledby={`${sectionId(c.id)}-title`}
          className="scroll-mt-20 lg:scroll-mt-6"
        >
          <h2 id={`${sectionId(c.id)}-title`} className="mb-4 text-2xl font-extrabold">
            {c.name[locale]}
          </h2>
          <ul className="grid gap-4 xl:grid-cols-2">
            {c.items.map((item) => (
              <li key={item.id}>
                <ItemCard item={item} locale={locale} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-center text-xs text-muted">{t.restaurant.sampleNote}</p>
    </MenuIsland>
  );
}

/**
 * One dish. No handlers here: `MenuIsland` reads `data-item-id` and
 * `data-item-action` from the tapped element, and sets `data-blocked` /
 * `data-soldout` on the card when the dish or the restaurant is unavailable.
 */
function ItemCard({ item, locale, t }: MenuContext & { item: MenuItem }) {
  const name = item.name[locale];
  // A plain <img> with next/image's optimized src/srcset, so the photo is not a client component.
  const { props: photo } = getImageProps({ src: item.image, alt: "", fill: true, sizes: "112px" });
  return (
    <article
      data-item-id={item.id}
      // Blocked cards dim only the photo (decorative) so the text keeps its 4.5:1 contrast.
      className="group relative flex h-full items-stretch gap-4 rounded-card border-2 border-line bg-card p-3 transition-colors hover:border-mint data-[blocked]:border-dashed data-[blocked]:bg-paper data-[blocked]:hover:border-line"
    >
      <button
        type="button"
        data-item-action="open"
        className="flex min-w-0 flex-1 flex-col gap-1 text-start after:absolute after:inset-0 after:rounded-card"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-bold">{name}</span>
          {item.popular ? (
            <Badge tone="violet" className="px-2 py-0.5 text-[11px]">
              {t.restaurant.popular}
            </Badge>
          ) : null}
        </span>
        <span className="line-clamp-2 text-sm text-muted">{item.description[locale]}</span>
        <span className="mt-auto flex items-center gap-2 pt-2 font-extrabold">
          {formatEGP(item.price, locale)}
          <Badge tone="alert" className="hidden px-2 py-0.5 text-[11px] group-data-[soldout]:inline-flex">
            {t.restaurant.soldOut}
          </Badge>
        </span>
      </button>
      <div className="relative size-28 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- optimized by getImageProps above; avoids hydrating one Image per dish */}
        <img
          {...photo}
          alt=""
          className="rounded-button object-cover group-data-[blocked]:opacity-50 group-data-[blocked]:grayscale"
        />
        <Button
          size="icon"
          data-item-action="add"
          aria-label={fill(t.restaurant.add, { name })}
          className="absolute -bottom-2 -start-2 z-10 size-11 rounded-full shadow-md"
        >
          <Plus aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </article>
  );
}
