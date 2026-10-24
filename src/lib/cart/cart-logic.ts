import type { Locale } from "@/i18n/config";

/** Pure cart rules. Prices are piasters and only indicative: the server reprices every order. */
export type Localized = Record<Locale, string>;

export type CartRestaurant = {
  id: string;
  slug: string;
  name: Localized;
  deliveryFee: number;
  minOrder: number;
};

export type CartLine = {
  /** item id + sorted option ids (+ notes), so the same choice merges into one line */
  key: string;
  itemId: string;
  name: Localized;
  image: string | null;
  /** base price + chosen option deltas, per unit */
  unitPrice: number;
  options: { id: string; name: Localized }[];
  notes: string;
  quantity: number;
};

export type Cart = { restaurant: CartRestaurant | null; lines: CartLine[] };

export const emptyCart: Cart = { restaurant: null, lines: [] };

export const MAX_QUANTITY = 20;

export function lineKey(itemId: string, optionIds: string[], notes = ""): string {
  return [itemId, ...[...optionIds].sort(), notes.trim()].join("|");
}

export type AddResult = { cart: Cart; status: "added" | "conflict" };

/** Add a line. A cart holds one restaurant; adding from another returns `conflict` and leaves the cart as is. */
export function addLine(cart: Cart, restaurant: CartRestaurant, line: CartLine): AddResult {
  if (cart.restaurant && cart.restaurant.id !== restaurant.id && cart.lines.length > 0) {
    return { cart, status: "conflict" };
  }
  const existing = cart.lines.find((l) => l.key === line.key);
  const lines = existing
    ? cart.lines.map((l) =>
        l.key === line.key ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + line.quantity) } : l,
      )
    : [...cart.lines, { ...line, quantity: Math.min(MAX_QUANTITY, line.quantity) }];
  return { cart: { restaurant, lines }, status: "added" };
}

/** Start over with this restaurant (after the user confirms clearing the old cart). */
export function replaceWith(restaurant: CartRestaurant, line: CartLine): Cart {
  return addLine(emptyCart, restaurant, line).cart;
}

export function setQuantity(cart: Cart, key: string, quantity: number): Cart {
  const lines =
    quantity <= 0
      ? cart.lines.filter((l) => l.key !== key)
      : cart.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l));
  return lines.length ? { ...cart, lines } : emptyCart;
}

export function itemCount(cart: Cart): number {
  return cart.lines.reduce((n, l) => n + l.quantity, 0);
}

export function cartTotals(cart: Cart) {
  const subtotal = cart.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const deliveryFee = cart.lines.length && cart.restaurant ? cart.restaurant.deliveryFee : 0;
  const minOrder = cart.restaurant?.minOrder ?? 0;
  return {
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    belowMinimum: subtotal > 0 && subtotal < minOrder,
    missingForMinimum: Math.max(0, minOrder - subtotal),
  };
}

/** Option-group rules for the item dialog: every group must have between min and max choices. */
export function isSelectionValid(
  groups: { id: string; min: number; max: number }[],
  selected: Record<string, string[]>,
) {
  return groups.every((g) => {
    const n = selected[g.id]?.length ?? 0;
    return n >= g.min && n <= g.max;
  });
}
