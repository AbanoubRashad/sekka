import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { startOfCairoDay } from "@/lib/time";
import { lineName } from "@/lib/orders/format";
import type { Point } from "@/components/tracking/delivery-map";

export type ActiveDelivery = {
  id: string;
  number: number;
  status: "accepted" | "preparing" | "ready" | "picked_up";
  total: number;
  paymentMethod: string;
  address: Record<string, string | null>;
  items: { name: { ar: string; en: string }; quantity: number }[];
  restaurant: { nameAr: string; nameEn: string };
  pickup: Point;
  dropoff: Point;
  courier: Point | null;
};

type Tracking = {
  pickup: { lat: number; lng: number; name_ar: string; name_en: string };
  dropoff: { lat: number; lng: number };
  courier: { lat: number | null; lng: number | null } | null;
};

/** The signed-in courier: status, today's numbers and the delivery in progress. */
export async function loadCourier() {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data: courier } = await supabase
    .from("couriers")
    .select("id, is_online, vehicle, active_order_id, status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!courier) return { courier: null } as const;

  const today = startOfCairoDay();
  const [{ data: offers }, { data: delivered }] = await Promise.all([
    supabase
      .from("courier_offers")
      .select("order_id, payout")
      .eq("courier_id", courier.id)
      .eq("status", "accepted"),
    supabase
      .from("orders")
      .select("id")
      .eq("courier_id", courier.id)
      .eq("status", "delivered")
      .gte("delivered_at", today),
  ]);
  const deliveredIds = new Set((delivered ?? []).map((o) => o.id));
  const earningsToday = (offers ?? [])
    .filter((o) => deliveredIds.has(o.order_id))
    .reduce((sum, o) => sum + o.payout, 0);

  let active: ActiveDelivery | null = null;
  if (courier.active_order_id) {
    const [{ data: order }, { data: tracking }] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, number, status, total, payment_method, address_snapshot, order_items(name_snapshot, names_snapshot, quantity)",
        )
        .eq("id", courier.active_order_id)
        .maybeSingle(),
      supabase.rpc("order_tracking", { p_order_id: courier.active_order_id }),
    ]);
    const tr = tracking as unknown as Tracking | null;
    if (
      order &&
      tr &&
      order.status !== "delivered" &&
      order.status !== "cancelled" &&
      order.status !== "placed"
    ) {
      active = {
        id: order.id,
        number: order.number,
        status: order.status as ActiveDelivery["status"],
        total: order.total,
        paymentMethod: order.payment_method,
        address: (order.address_snapshot as Record<string, string | null>) ?? {},
        items: order.order_items.map((i) => ({
          name: { ar: lineName(i, "ar"), en: lineName(i, "en") },
          quantity: i.quantity,
        })),
        restaurant: { nameAr: tr.pickup.name_ar, nameEn: tr.pickup.name_en },
        pickup: { lat: tr.pickup.lat, lng: tr.pickup.lng },
        dropoff: { lat: tr.dropoff.lat, lng: tr.dropoff.lng },
        courier:
          tr.courier && tr.courier.lat !== null && tr.courier.lng !== null
            ? { lat: tr.courier.lat, lng: tr.courier.lng }
            : null,
      };
    }
  }

  return {
    courier: {
      id: courier.id,
      isOnline: courier.is_online,
      vehicle: courier.vehicle,
      status: courier.status,
    },
    active,
    stats: { earningsToday, deliveriesToday: deliveredIds.size },
  } as const;
}
