import { describe, expect, it } from "vitest";
import {
  addLine,
  cartTotals,
  emptyCart,
  isSelectionValid,
  itemCount,
  lineKey,
  replaceWith,
  setQuantity,
  type CartLine,
  type CartRestaurant,
} from "./cart-logic";

const omda: CartRestaurant = {
  id: "r1",
  slug: "koshary-beit-el-omda",
  name: { ar: "كشري بيت العمدة", en: "Beit El Omda Koshary" },
  deliveryFee: 2100,
  minOrder: 7000,
};
const pizza: CartRestaurant = { ...omda, id: "r2", slug: "corner-pizza" };

const line = (itemId: string, unitPrice: number, optionIds: string[] = [], quantity = 1): CartLine => ({
  key: lineKey(itemId, optionIds),
  itemId,
  name: { ar: itemId, en: itemId },
  image: null,
  unitPrice,
  options: optionIds.map((id) => ({ id, name: { ar: id, en: id } })),
  notes: "",
  quantity,
});

describe("cart", () => {
  it("merges the same item and options into one line", () => {
    let cart = addLine(emptyCart, omda, line("jumbo", 6500, ["b", "a"])).cart;
    cart = addLine(cart, omda, line("jumbo", 6500, ["a", "b"], 2)).cart;
    expect(cart.lines).toHaveLength(1);
    expect(itemCount(cart)).toBe(3);
  });

  it("keeps different options as separate lines", () => {
    let cart = addLine(emptyCart, omda, line("jumbo", 6500, ["small"])).cart;
    cart = addLine(cart, omda, line("jumbo", 8500, ["large"])).cart;
    expect(cart.lines).toHaveLength(2);
  });

  it("refuses items from a second restaurant until the user starts over", () => {
    const cart = addLine(emptyCart, omda, line("jumbo", 6500)).cart;
    const result = addLine(cart, pizza, line("margherita", 15000));
    expect(result.status).toBe("conflict");
    expect(result.cart).toBe(cart);
    expect(replaceWith(pizza, line("margherita", 15000)).restaurant?.id).toBe("r2");
  });

  it("computes totals and the minimum order gap", () => {
    const cart = addLine(emptyCart, omda, line("medium", 4500)).cart;
    expect(cartTotals(cart)).toEqual({
      subtotal: 4500,
      deliveryFee: 2100,
      total: 6600,
      belowMinimum: true,
      missingForMinimum: 2500,
    });
    expect(cartTotals(setQuantity(cart, cart.lines[0].key, 2)).belowMinimum).toBe(false);
  });

  it("empties the cart when the last line reaches zero", () => {
    const cart = addLine(emptyCart, omda, line("jumbo", 6500)).cart;
    expect(setQuantity(cart, cart.lines[0].key, 0)).toEqual(emptyCart);
  });

  it("validates option groups against min and max", () => {
    const groups = [
      { id: "size", min: 1, max: 1 },
      { id: "extras", min: 0, max: 2 },
    ];
    expect(isSelectionValid(groups, { size: ["jumbo"] })).toBe(true);
    expect(isSelectionValid(groups, {})).toBe(false);
    expect(isSelectionValid(groups, { size: ["jumbo"], extras: ["a", "b", "c"] })).toBe(false);
  });
});
