"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { cartTotals, setQuantity } from "@/lib/cart/cart-logic";
import { setCart, useCart } from "@/lib/cart/cart-store";
import { formatEGP } from "@/lib/format";
import { cn, fill } from "@/lib/utils";

type CartPanelProps = {
  locale: Locale;
  t: Dictionary["cart"];
  /** The restaurant whose page we're on, to flag a cart from somewhere else. */
  currentRestaurantId?: string;
  /** Hide the continue button (e.g. on the checkout page itself). */
  showContinue?: boolean;
  /** Exact fee for the chosen address (checkout); otherwise the restaurant's typical fee is shown as an estimate. */
  deliveryFee?: number;
  /** Promo discount accepted at checkout. */
  discount?: number;
  className?: string;
};

/** Cart contents, fee breakdown and the continue button. Used in the sticky column and the mobile sheet. */
export function CartPanel({
  locale,
  t,
  currentRestaurantId,
  showContinue = true,
  deliveryFee,
  discount = 0,
  className,
}: CartPanelProps) {
  const cart = useCart();
  const base = cartTotals(cart);
  const fee = deliveryFee ?? base.deliveryFee;
  const totals = { ...base, deliveryFee: fee, total: base.subtotal + fee - discount };
  const money = (p: number) => formatEGP(p, locale);
  const fromElsewhere = cart.restaurant && currentRestaurantId && cart.restaurant.id !== currentRestaurantId;

  if (!cart.lines.length || !cart.restaurant) {
    return (
      <div className={cn("flex flex-col items-center gap-3 py-8 text-center", className)}>
        <span className="flex size-16 items-center justify-center rounded-full bg-mint-soft text-mint-ink">
          <ShoppingBag aria-hidden="true" className="size-7" />
        </span>
        <p className="text-lg font-bold">{t.empty}</p>
        <p className="max-w-56 text-sm text-muted">{t.emptyHint}</p>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {fromElsewhere ? (
        <div className="flex flex-col gap-2 rounded-button bg-pink-soft p-3 text-sm text-pink-ink">
          <p className="font-semibold">{fill(t.otherRestaurant, { name: cart.restaurant.name[locale] })}</p>
          <Link
            href={`/${locale}/r/${cart.restaurant.slug}`}
            className="font-bold underline underline-offset-4"
          >
            {t.goToRestaurant}
          </Link>
        </div>
      ) : (
        <p className="text-sm text-muted">{fill(t.from, { name: cart.restaurant.name[locale] })}</p>
      )}

      <ul className="flex flex-col divide-y-2 divide-line">
        {cart.lines.map((line) => {
          const name = line.name[locale];
          return (
            <li key={line.key} className="flex items-start gap-3 py-3 first:pt-0">
              {line.image ? (
                <Image
                  src={line.image}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 shrink-0 rounded-xl object-cover"
                />
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="leading-snug font-bold">{name}</p>
                {line.options.length || line.notes ? (
                  <p className="text-xs text-muted">
                    {[...line.options.map((o) => o.name[locale]), line.notes].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <QuantityStepper
                    value={line.quantity}
                    onChange={(q) => setCart(setQuantity(cart, line.key, q))}
                    locale={locale}
                    increaseLabel={fill(t.increase, { name })}
                    decreaseLabel={fill(t.decrease, { name })}
                  />
                  <span className="font-extrabold">{money(line.unitPrice * line.quantity)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="flex flex-col gap-2 border-t-2 border-line pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">{t.items}</dt>
          <dd>{money(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">{deliveryFee === undefined ? t.deliveryEstimate : t.delivery}</dt>
          <dd>{money(totals.deliveryFee)}</dd>
        </div>
        {discount > 0 ? (
          <div className="flex justify-between font-semibold text-mint-ink">
            <dt>{t.discount}</dt>
            <dd>−{money(discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between border-t-2 border-line pt-3 text-lg font-extrabold">
          <dt>{t.total}</dt>
          <dd>{money(totals.total)}</dd>
        </div>
      </dl>

      {totals.belowMinimum ? (
        <p className="rounded-button bg-butter px-3 py-2 text-sm font-semibold" role="status">
          {fill(t.minOrderGap, { amount: money(totals.missingForMinimum) })}
        </p>
      ) : null}

      {!showContinue ? null : totals.belowMinimum ? (
        <Button size="lg" disabled className="w-full">
          {t.continue}
        </Button>
      ) : (
        <Button asChild size="lg" className="w-full">
          <Link href={`/${locale}/checkout`}>{t.continue}</Link>
        </Button>
      )}
      {showContinue ? <p className="text-center text-xs text-muted">{t.signInHint}</p> : null}
    </div>
  );
}
