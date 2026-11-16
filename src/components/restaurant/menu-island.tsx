"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Clock, ShoppingBag } from "lucide-react";
import { CartPanel } from "@/components/cart/cart-panel";
import { addLine, cartTotals, itemCount, lineKey, replaceWith, type CartLine } from "@/lib/cart/cart-logic";
import type { CartRestaurant } from "@/lib/cart/cart-logic";
import { setCart, useCart } from "@/lib/cart/cart-store";
import { formatEGP, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveMenu } from "@/lib/use-live-menu";
import type { MenuContext, MenuItem } from "./types";

// The dialogs (and Radix Dialog with them) load after the page has painted; see preloadDialogs.
const loadItemDialog = () => import("./item-dialog");
const loadDialogs = () => import("./restaurant-dialogs");
const ItemDialog = dynamic(() => loadItemDialog().then((m) => m.ItemDialog), { ssr: false });
const CartSheet = dynamic(() => loadDialogs().then((m) => m.CartSheet), { ssr: false });
const SwitchRestaurantDialog = dynamic(() => loadDialogs().then((m) => m.SwitchRestaurantDialog), {
  ssr: false,
});

/** Fetch the dialog code once the browser is idle, so the first tap opens them without a wait. */
function preloadDialogs() {
  const run = () => void Promise.all([loadItemDialog(), loadDialogs()]);
  // Safari has no requestIdleCallback
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 2000);
  return () => window.clearTimeout(id);
}

export type MenuCategoryLink = { sectionId: string; name: string; count: string };

type MenuIslandProps = MenuContext & {
  restaurant: CartRestaurant;
  /** Every dish by id: what the cart and the item dialog need. */
  items: Record<string, MenuItem>;
  categories: MenuCategoryLink[];
  /** The menu sections, rendered on the server (see RestaurantMenu). */
  children: ReactNode;
};

/**
 * The only client code on the restaurant page. The dish cards arrive as plain
 * server HTML; this island listens for taps on them (`data-item-action`),
 * overlays the live sold-out / closed state, and owns the cart, the dialogs
 * and the category tabs.
 *
 * Desktop: categories (scroll-spy) | items | sticky cart.
 * Mobile: sticky category tabs, items, floating cart bar + cart sheet.
 */
export function MenuIsland({ restaurant, items, categories, locale, t, children }: MenuIslandProps) {
  const cart = useCart();
  const [openItem, setOpenItem] = useState<MenuItem | null>(null);
  const [pending, setPending] = useState<CartLine | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const cartBar = useRef<HTMLButtonElement>(null);
  const itemOpener = useRef<HTMLElement | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const active = useScrollSpy(categories.map((c) => c.sectionId));
  const live = useLiveMenu(restaurant.id);
  const closed = live.isOpen === false;

  useEffect(preloadDialogs, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // The cards are server HTML, so the live state is written onto them directly:
  // `data-soldout` / `data-blocked` drive the styles, and the add button is really disabled.
  useEffect(() => {
    list.current?.querySelectorAll<HTMLElement>("[data-item-id]").forEach((card) => {
      const soldOut = live.soldOut.has(card.dataset.itemId ?? "");
      const blocked = soldOut || closed;
      card.toggleAttribute("data-soldout", soldOut);
      card.toggleAttribute("data-blocked", blocked);
      card.querySelectorAll<HTMLButtonElement>('[data-item-action="add"]').forEach((button) => {
        button.disabled = blocked;
      });
    });
  }, [live, closed, children]);

  function openItemDialog(item: MenuItem) {
    itemOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpenItem(item);
  }

  function add(line: CartLine) {
    const result = addLine(cart, restaurant, line);
    if (result.status === "conflict") {
      setPending(line);
    } else {
      setCart(result.cart);
      setToast(`${t.restaurant.added}: ${line.name[locale]}`);
    }
    setOpenItem(null);
  }

  /** One listener for every card: the tapped element says what to do, its card says which dish. */
  function onItemsClick(e: MouseEvent<HTMLDivElement>) {
    const target = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-item-action]") : null;
    const id = target?.closest<HTMLElement>("[data-item-id]")?.dataset.itemId;
    const item = id ? items[id] : undefined;
    if (!target || !item) return;
    if (closed || live.soldOut.has(item.id)) return;
    // Items without options go straight to the cart; the rest open the dialog.
    if (target.dataset.itemAction === "add" && item.optionGroups.length === 0) {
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
      return;
    }
    openItemDialog(item);
  }

  const count = itemCount(cart);
  const { total } = cartTotals(cart);
  // emptying the cart from the sheet closes it for good
  if (count === 0 && cartOpen) setCartOpen(false);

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
          {categories.map((c) => {
            const isActive = active === c.sectionId;
            return (
              <li key={c.sectionId} className="shrink-0">
                <a
                  href={`#${c.sectionId}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(c.sectionId);
                  }}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-3 rounded-button px-4 font-bold whitespace-nowrap transition-colors",
                    isActive ? "bg-violet text-mint" : "text-violet hover:bg-mint-soft",
                  )}
                >
                  {c.name}
                  <span className={cn("hidden text-xs lg:inline", isActive ? "text-mint" : "text-muted")}>
                    {c.count}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* items */}
      <div ref={list} onClick={onItemsClick} className="flex min-w-0 flex-col gap-10">
        {closed ? (
          <p
            role="status"
            className="flex items-center gap-3 rounded-card bg-pink-soft p-4 font-bold text-pink-ink"
          >
            <Clock aria-hidden="true" className="size-5 shrink-0" />
            {t.restaurant.closedNow}
          </p>
        ) : null}
        {children}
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
        <button
          ref={cartBar}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-4 z-30 flex min-h-16 items-center gap-3 rounded-card bg-violet px-4 text-butter shadow-xl lg:hidden"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-mint font-extrabold text-violet">
            {formatNumber(count, locale)}
          </span>
          <span className="flex-1 text-start text-lg font-bold">{t.cart.view}</span>
          <span className="text-lg font-extrabold text-mint">{formatEGP(total, locale)}</span>
        </button>
      ) : null}
      {cartOpen && count > 0 ? (
        <CartSheet
          open
          onOpenChange={setCartOpen}
          count={count}
          restaurantId={restaurant.id}
          returnFocusTo={cartBar}
          locale={locale}
          t={t}
        />
      ) : null}

      {openItem ? (
        <ItemDialog
          item={openItem}
          onOpenChange={(open) => !open && setOpenItem(null)}
          onAdd={add}
          returnFocusTo={itemOpener}
          locale={locale}
          t={t}
        />
      ) : null}

      {pending ? (
        <SwitchRestaurantDialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          otherRestaurant={cart.restaurant?.name[locale] ?? ""}
          onConfirm={() => {
            setCart(replaceWith(restaurant, pending));
            setToast(`${t.restaurant.added}: ${pending.name[locale]}`);
            setPending(null);
          }}
          t={t}
        />
      ) : null}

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
