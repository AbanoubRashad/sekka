import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { startOfCairoDay } from "@/lib/time";
import { lineName } from "@/lib/orders/format";

export type PartnerOrder = {
  id: string;
  number: number;
  status: "placed" | "accepted" | "preparing" | "ready" | "picked_up";
  placedAt: string;
  acceptedAt: string | null;
  prepMinutes: number | null;
  total: number;
  paymentMethod: string;
  hasCourier: boolean;
  area: string | null;
  items: {
    id: string;
    name: { ar: string; en: string };
    quantity: number;
    options: { ar: string; en: string }[];
    notes: string | null;
  }[];
};

export type PartnerMenuItem = {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  price: number;
  available: boolean;
  popular: boolean;
  image: string | null;
  optionGroups: PartnerOptionGroup[];
};
export type PartnerOption = { id: string; nameAr: string; nameEn: string; priceDelta: number };
export type PartnerOptionGroup = {
  id: string;
  nameAr: string;
  nameEn: string;
  minSelect: number;
  maxSelect: number;
  options: PartnerOption[];
};
export type PartnerCategory = { id: string; nameAr: string; nameEn: string; items: PartnerMenuItem[] };

type Snapshot = { name_ar?: string; name_en?: string };

/**
 * Everything the partner dashboard shows for one restaurant the user owns.
 * `slug` picks among several restaurants; defaults to the first one.
 */
export async function loadPartnerDashboard(slug?: string) {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();

  const { data: owned } = await supabase
    .from("restaurants")
    .select("id, slug, name_ar, name_en, is_open, avg_prep_minutes, cover_path")
    .eq("owner_id", user.id)
    .order("name_ar");
  if (!owned?.length) return { restaurants: [], restaurant: null } as const;
  const restaurant = owned.find((r) => r.slug === slug) ?? owned[0];

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const today = startOfCairoDay();

  const [{ data: active }, { data: delivered }, { data: categories }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, number, status, placed_at, accepted_at, prep_minutes, total, payment_method, courier_id, address_snapshot, order_items(id, name_snapshot, names_snapshot, quantity, options_snapshot, notes)",
      )
      .eq("restaurant_id", restaurant.id)
      .in("status", ["placed", "accepted", "preparing", "ready", "picked_up"])
      .gte("placed_at", since)
      .order("placed_at", { ascending: true }),
    supabase
      .from("orders")
      .select("subtotal")
      .eq("restaurant_id", restaurant.id)
      .eq("status", "delivered")
      .gte("delivered_at", today),
    supabase
      .from("menu_categories")
      .select(
        "id, name_ar, name_en, sort, menu_items(id, name_ar, name_en, description_ar, description_en, price, is_available, is_popular, image_path, sort, created_at, option_groups(id, name_ar, name_en, min_select, max_select, options(id, name_ar, name_en, price_delta)))",
      )
      .eq("restaurant_id", restaurant.id)
      .order("sort"),
  ]);

  const orders: PartnerOrder[] = (active ?? []).map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status as PartnerOrder["status"],
    placedAt: o.placed_at,
    acceptedAt: o.accepted_at,
    prepMinutes: o.prep_minutes,
    total: o.total,
    paymentMethod: o.payment_method,
    hasCourier: o.courier_id !== null,
    area: ((o.address_snapshot as Record<string, string | null> | null)?.label as string | null) ?? null,
    items: o.order_items.map((i) => ({
      id: i.id,
      name: { ar: lineName(i, "ar"), en: lineName(i, "en") },
      quantity: i.quantity,
      options: ((i.options_snapshot as Snapshot[] | null) ?? []).map((s) => ({
        ar: s.name_ar ?? "",
        en: s.name_en ?? "",
      })),
      notes: i.notes,
    })),
  }));

  const menu: PartnerCategory[] = (categories ?? []).map((c) => ({
    id: c.id,
    nameAr: c.name_ar,
    nameEn: c.name_en,
    items: [...c.menu_items]
      .sort((a, b) => a.sort - b.sort || a.created_at.localeCompare(b.created_at))
      .map((i) => ({
        id: i.id,
        nameAr: i.name_ar,
        nameEn: i.name_en,
        descriptionAr: i.description_ar ?? "",
        descriptionEn: i.description_en ?? "",
        price: i.price,
        available: i.is_available,
        popular: i.is_popular,
        image: i.image_path,
        // required groups first, then by name; options cheapest first (same order as the customer page)
        optionGroups: [...i.option_groups]
          .sort((a, b) => b.min_select - a.min_select || a.name_en.localeCompare(b.name_en))
          .map((g) => ({
            id: g.id,
            nameAr: g.name_ar,
            nameEn: g.name_en,
            minSelect: g.min_select,
            maxSelect: g.max_select,
            options: [...g.options]
              .sort((a, b) => a.price_delta - b.price_delta || a.name_en.localeCompare(b.name_en))
              .map((o) => ({ id: o.id, nameAr: o.name_ar, nameEn: o.name_en, priceDelta: o.price_delta })),
          })),
      })),
  }));

  const deliveredToday = delivered ?? [];
  return {
    restaurants: owned.map((r) => ({ slug: r.slug, nameAr: r.name_ar, nameEn: r.name_en })),
    restaurant: {
      id: restaurant.id,
      slug: restaurant.slug,
      nameAr: restaurant.name_ar,
      nameEn: restaurant.name_en,
      isOpen: restaurant.is_open,
      prepMinutes: restaurant.avg_prep_minutes,
      cover: restaurant.cover_path,
    },
    orders,
    menu,
    stats: {
      ordersToday: deliveredToday.length + orders.filter((o) => o.placedAt >= today).length,
      revenueToday: deliveredToday.reduce((sum, o) => sum + o.subtotal, 0),
      active: orders.length,
    },
  } as const;
}
