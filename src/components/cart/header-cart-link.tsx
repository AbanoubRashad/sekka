"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { itemCount } from "@/lib/cart/cart-logic";
import { useCart } from "@/lib/cart/cart-store";
import { formatNumber } from "@/lib/format";

/** Cart icon with a count; links back to the restaurant the cart belongs to. Hidden while the cart is empty. */
export function HeaderCartLink({ locale, label }: { locale: Locale; label: string }) {
  const cart = useCart();
  const count = itemCount(cart);
  if (!count || !cart.restaurant) return null;
  return (
    <Link
      href={`/${locale}/r/${cart.restaurant.slug}`}
      aria-label={`${label} (${formatNumber(count, locale)})`}
      className="relative flex size-11 items-center justify-center rounded-full bg-white/10 text-butter hover:bg-white/20"
    >
      <ShoppingBag aria-hidden="true" className="size-5" />
      <span className="absolute -end-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-pink px-1 text-xs font-extrabold text-violet">
        {formatNumber(count, locale)}
      </span>
    </Link>
  );
}
