"use client";

import type { RefObject } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CartPanel } from "@/components/cart/cart-panel";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";
import type { MenuContext } from "./types";

// Loaded on demand by RestaurantMenu, so Radix Dialog stays out of the page's first JavaScript.

/** Mobile cart as a bottom sheet. */
export function CartSheet({
  open,
  onOpenChange,
  count,
  restaurantId,
  returnFocusTo,
  locale,
  t,
}: MenuContext & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  restaurantId: string;
  /** The cart bar that opened the sheet (there is no Dialog.Trigger to return focus to). */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/50" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            if (!returnFocusTo.current) return;
            e.preventDefault();
            returnFocusTo.current.focus();
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col gap-3 overflow-y-auto rounded-t-card-lg bg-card p-5 text-violet focus:outline-none"
        >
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
          <CartPanel locale={locale} t={t.cart} currentRestaurantId={restaurantId} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The cart holds another restaurant's items: start a new cart or keep the old one. */
export function SwitchRestaurantDialog({
  open,
  onOpenChange,
  otherRestaurant,
  onConfirm,
  t,
}: Pick<MenuContext, "t"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  otherRestaurant: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/50" />
        <Dialog.Content className="fixed inset-0 z-50 m-auto flex h-fit w-[calc(100%-2rem)] max-w-md flex-col gap-4 rounded-card-lg bg-card p-6 text-violet focus:outline-none">
          <Dialog.Title className="text-xl font-extrabold">{t.restaurant.conflictTitle}</Dialog.Title>
          <Dialog.Description className="text-muted">
            {fill(t.restaurant.conflictBody, { name: otherRestaurant })}
          </Dialog.Description>
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="ghost">{t.restaurant.cancel}</Button>
            </Dialog.Close>
            <Button variant="dark" onClick={onConfirm}>
              {t.restaurant.conflictConfirm}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
