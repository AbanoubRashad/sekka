import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import type { SampleCategory } from "@/lib/sample-catalog";
import type { CartRestaurant } from "@/lib/cart/cart-logic";

/** What the client-side menu needs: the cart identity of the restaurant plus its menu. */
export type MenuRestaurant = CartRestaurant & { menu: SampleCategory[] };
export type MenuItem = SampleCategory["items"][number];
export type MenuLabels = Pick<Dictionary, "restaurant" | "cart">;
export type MenuContext = { locale: Locale; t: MenuLabels };
