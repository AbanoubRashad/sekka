"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Dialog } from "radix-ui";
import { Clock, Plus, ShoppingBag, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CartPanel } from "@/components/cart/cart-panel";
import { addLine, cartTotals, itemCount, lineKey, replaceWith, type CartLine } from "@/lib/cart/cart-logic";
import { setCart, useCart } from "@/lib/cart/cart-store";
import { formatEGP, formatNumber } from "@/lib/format";
import { cn, fill } from "@/lib/utils";
import { useLiveMenu } from "@/lib/use-live-menu";
import { ItemDialog } from "./item-dialog";
import type { MenuContext, MenuItem, MenuRestaurant } from "./types";

type RestaurantMenuProps = MenuContext & { restaurant: MenuRestaurant };

const sectionId = (categoryId: string) => `cat-${categoryId}`;

/**
 * Desktop: categories (scroll-spy) | items in a 2-column grid | sticky cart.
 * Mobile: sticky category tabs, one column of items, floating cart bar + cart sheet.
 */
export function RestaurantMenu({ restaurant, locale, t }: RestaurantMenuProps) {
  const cart = useCart();
  const [openItem, setOpenItem] = useState<MenuItem | null>(null);
  const [pending, setPending] = useState<CartLine | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const active = useScrollSpy(restaurant.menu.map((c) => sectionId(c.id)));
  const { menu, ...cartRestaurant } = restaurant;
  const live = useLiveMenu(restaurant.id);
  const closed = live.isOpen === false;

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  function add(line: CartLine) {
    const result = addLine(cart, cartRestaurant, line);
    if (result.status === "conflict") {
      setPending(line);
    } else {
      setCart(result.cart);
      setToast(`${t.restaurant.added}: ${line.name[locale]}`);
    }
    setOpenItem(null);
  }

  function quickAdd(item: MenuItem) {
    if (closed || live.soldOut.has(item.id)) return;
    // Items without options go straight to the cart; the rest open the dialog.
    if (item.optionGroups.length) return setOpenItem(item);
    add({
      key: lineKey(item.id, []),
      itemId: item.id,
      name: item.name,
      image: item.image,
      unitPrice: item.price,
      options: [],
      notes: "",
      quantity: 1,
    });
  }

  const count = itemCount(cart);
  const { total } = cartTotals(cart);

  return (
    <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-6 px-4 pb-32 md:px-6 lg:grid-cols-[220px_minmax(0,1fr)_340px] lg:pb-16">
      {/* categories */}
      <nav aria-label={t.restaurant.categories} className="sticky top-0 z-20 min-w-0 lg:top-6 lg:self-start">
        <ul
          className={cn(
            "-mx-4 flex gap-2 overflow-x-auto border-b-2 border-line bg-paper/95 px-4 py-3 backdrop-blur [scrollbar-width:none]",
            "lg:static lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:rounded-card lg:border-2 lg:bg-card lg:p-3",
          )}
        >
          {menu.map((c) => {
            const isActive = active === sectionId(c.id);
            return (
              <li key={c.id} className="shrink-0">
                <a
                  href={`#${sectionId(c.id)}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(sectionId(c.id));
                  }}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-3 rounded-button px-4 font-bold whitespace-nowrap transition-colors",
                    isActive ? "bg-violet text-mint" : "text-violet hover:bg-mint-soft",
                  )}
                >
                  {c.name[locale]}
                  <span className={cn("hidden text-xs lg:inline", isActive ? "text-mint" : "text-muted")}>
                    {formatNumber(c.items.length, locale)}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* items */}
      <div className="flex min-w-0 flex-col gap-10">
        {closed ? (
          <p
            role="status"
            className="flex items-center gap-3 rounded-card bg-pink-soft p-4 font-bold text-pink-ink"
          >
            <Clock aria-hidden="true" className="size-5 shrink-0" />
            {t.restaurant.closedNow}
          </p>
        ) : null}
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
                  <ItemCard
                    item={item}
                    locale={locale}
                    t={t}
                    soldOut={live.soldOut.has(item.id)}
                    disabled={closed}
                    onOpen={() => !closed && !live.soldOut.has(item.id) && setOpenItem(item)}
                    onQuickAdd={() => quickAdd(item)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-center text-xs text-muted">{t.restaurant.sampleNote}</p>
      </div>

      {/* cart (desktop) */}
      <aside aria-labelledby="cart-title" className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
        <div className="rounded-card border-2 border-line bg-card p-5">
          <h2 id="cart-title" className="mb-3 text-2xl font-extrabold">
            {t.cart.title}
          </h2>
          <CartPanel locale={locale} t={t.cart} currentRestaurantId={restaurant.id} />
        </div>
      </aside>

      {/* floating cart bar (mobile) */}
      {count > 0 ? (
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="fixed inset-x-4 bottom-4 z-30 flex min-h-16 items-center gap-3 rounded-card bg-violet px-4 text-butter shadow-xl lg:hidden"
            >
              <span className="flex size-9 items-center justify-center rounded-full bg-mint font-extrabold text-violet">
                {formatNumber(count, locale)}
              </span>
              <span className="flex-1 text-start text-lg font-bold">{t.cart.view}</span>
              <span className="text-lg font-extrabold text-mint">{formatEGP(total, locale)}</span>
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/50" />
            <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col gap-3 overflow-y-auto rounded-t-card-lg bg-card p-5 text-violet focus:outline-none">
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-2xl font-extrabold">{t.cart.title}</Dialog.Title>
                <Dialog.Close
                  aria-label={t.restaurant.close}
                  className="flex size-11 items-center justify-center rounded-full bg-paper"
                >
                  <X aria-hidden="true" className="size-5" />
                </Dialog.Close>
              </div>
              <Dialog.Description className="sr-only">
                {fill(t.cart.count, { n: formatNumber(count, locale) })}
              </Dialog.Description>
              <CartPanel locale={locale} t={t.cart} currentRestaurantId={restaurant.id} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : null}

      <ItemDialog
        item={openItem}
        onOpenChange={(open) => !open && setOpenItem(null)}
        onAdd={add}
        locale={locale}
        t={t}
      />

      {/* switching restaurants */}
      <Dialog.Root open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/50" />
          <Dialog.Content className="fixed inset-0 z-50 m-auto flex h-fit w-[calc(100%-2rem)] max-w-md flex-col gap-4 rounded-card-lg bg-card p-6 text-violet focus:outline-none">
            <Dialog.Title className="text-xl font-extrabold">{t.restaurant.conflictTitle}</Dialog.Title>
            <Dialog.Description className="text-muted">
              {fill(t.restaurant.conflictBody, { name: cart.restaurant?.name[locale] ?? "" })}
            </Dialog.Description>
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="ghost">{t.restaurant.cancel}</Button>
              </Dialog.Close>
              <Button
                variant="dark"
                onClick={() => {
                  if (pending) {
                    setCart(replaceWith(cartRestaurant, pending));
                    setToast(`${t.restaurant.added}: ${pending.name[locale]}`);
                  }
                  setPending(null);
                }}
              >
                {t.restaurant.conflictConfirm}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* toast */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4"
      >
        {toast ? (
          <p className="flex items-center gap-2 rounded-full bg-violet px-5 py-3 font-bold text-mint shadow-lg">
            <ShoppingBag aria-hidden="true" className="size-4" />
            {toast}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ItemCard({
  item,
  locale,
  t,
  onOpen,
  onQuickAdd,
  soldOut = false,
  disabled = false,
}: MenuContext & {
  item: MenuItem;
  onOpen: () => void;
  onQuickAdd: () => void;
  soldOut?: boolean;
  disabled?: boolean;
}) {
  const name = item.name[locale];
  const blocked = soldOut || disabled;
  return (
    <article
      className={cn(
        "group relative flex h-full items-stretch gap-4 rounded-card border-2 border-line bg-card p-3 transition-colors",
        // Dim only the photo (decorative) so text keeps its 4.5:1 contrast.
        blocked ? "border-dashed bg-paper" : "hover:border-mint",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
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
          {soldOut ? (
            <Badge tone="alert" className="px-2 py-0.5 text-[11px]">
              {t.restaurant.soldOut}
            </Badge>
          ) : null}
        </span>
      </button>
      <div className="relative size-28 shrink-0">
        <Image
          src={item.image}
          alt=""
          fill
          sizes="112px"
          className={cn("rounded-button object-cover", blocked && "opacity-50 grayscale")}
        />
        <Button
          size="icon"
          onClick={onQuickAdd}
          disabled={blocked}
          aria-label={fill(t.restaurant.add, { name })}
          className="absolute -bottom-2 -start-2 z-10 size-11 rounded-full shadow-md"
        >
          <Plus aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </article>
  );
}

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", `#${id}`);
}

/** The section currently near the top of the viewport. */
function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  const visible = useRef(new Map<string, boolean>());
  const key = ids.join(",");

  useEffect(() => {
    const list = key.split(",");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => visible.current.set(e.target.id, e.isIntersecting));
        const first = list.find((id) => visible.current.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-80px 0px -55% 0px" },
    );
    list.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [key]);

  return active;
}
