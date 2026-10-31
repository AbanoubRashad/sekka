import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { startOfCairoDay } from "@/lib/time";

/** Everything the admin overview shows. RLS lets admins read all rows. */
export async function loadAdminOverview() {
  const supabase = await createSupabaseServerClient();
  const today = startOfCairoDay();

  const [{ data: orders }, { data: todayOrders }, { data: couriers }, { data: restaurants }] =
    await Promise.all([
      supabase
        .from("orders")
        .select("id, number, status, total, placed_at, courier_id, restaurants(name_ar, name_en)")
        .order("placed_at", { ascending: false })
        .limit(25),
      supabase.from("orders").select("status, total").gte("placed_at", today),
      supabase
        .from("couriers")
        .select("id, user_id, vehicle, is_online, active_order_id, last_seen_at")
        .order("is_online", { ascending: false }),
      supabase
        .from("restaurants")
        .select("id, slug, name_ar, name_en, is_open, status, rating_avg, zones(name_ar, name_en)")
        .order("name_ar"),
    ]);

  const userIds = (couriers ?? []).map((c) => c.user_id);
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", userIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? ""]));
  // Same rule as place_order: switched on, not paused, approved and inside today's hours.
  const openNow = new Map(
    await Promise.all(
      (restaurants ?? []).map(async (r) => {
        const { data } = await supabase.rpc("restaurant_open_now", { p_restaurant_id: r.id });
        return [r.id, data === true] as const;
      }),
    ),
  );

  const todayList = todayOrders ?? [];
  const delivered = todayList.filter((o) => o.status === "delivered");
  return {
    kpis: {
      ordersToday: todayList.length,
      gmvToday: delivered.reduce((s, o) => s + o.total, 0),
      active: todayList.filter((o) => !["delivered", "cancelled"].includes(o.status)).length,
      couriersOnline: (couriers ?? []).filter((c) => c.is_online).length,
      couriersTotal: (couriers ?? []).length,
      restaurantsOpen: (restaurants ?? []).filter((r) => openNow.get(r.id)).length,
      restaurantsTotal: (restaurants ?? []).length,
    },
    orders: (orders ?? []).map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      total: o.total,
      placedAt: o.placed_at,
      hasCourier: o.courier_id !== null,
      restaurant: o.restaurants ? { ar: o.restaurants.name_ar, en: o.restaurants.name_en } : null,
    })),
    couriers: (couriers ?? []).map((c) => ({
      id: c.id,
      name: nameOf.get(c.user_id) ?? "",
      vehicle: c.vehicle,
      isOnline: c.is_online,
      busy: c.active_order_id !== null,
      lastSeenAt: c.last_seen_at,
    })),
    restaurants: (restaurants ?? []).map((r) => ({
      id: r.id,
      slug: r.slug,
      name: { ar: r.name_ar, en: r.name_en },
      zone: r.zones ? { ar: r.zones.name_ar, en: r.zones.name_en } : null,
      isOpen: openNow.get(r.id) ?? false,
      switchedOn: r.is_open,
      status: r.status,
      rating: Number(r.rating_avg ?? 0),
    })),
  };
}

export type AdminOverview = Awaited<ReturnType<typeof loadAdminOverview>>;

/** Restaurants to approve or suspend, and every zone with its fees (admin manage page). */
export async function loadAdminManage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: restaurants }, { data: zones }, { data: couriers }] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id, slug, name_ar, name_en, status, created_at, zones(name_ar, name_en), profiles(full_name)")
      .order("created_at", { ascending: false }),
    supabase
      .from("zones")
      .select("id, slug, name_ar, name_en, base_delivery_fee, per_km_fee, is_active")
      .order("name_en"),
    supabase
      .from("couriers")
      .select("id, user_id, vehicle, plate, status, is_online, rating_avg, rating_count"),
  ]);
  const userIds = (couriers ?? []).map((c) => c.user_id);
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", userIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name ?? ""]));
  const order = { pending: 0, suspended: 1, approved: 2 } as const;
  return {
    restaurants: (restaurants ?? [])
      .map((r) => ({
        id: r.id,
        slug: r.slug,
        name: { ar: r.name_ar, en: r.name_en },
        zone: r.zones ? { ar: r.zones.name_ar, en: r.zones.name_en } : null,
        owner: r.profiles?.full_name ?? "",
        status: r.status,
      }))
      .sort((a, b) => order[a.status] - order[b.status]),
    couriers: (couriers ?? [])
      .map((c) => ({
        id: c.id,
        name: nameOf.get(c.user_id) ?? "",
        vehicle: c.vehicle,
        plate: c.plate,
        status: c.status,
        online: c.is_online,
        rating: c.rating_count ? Number(c.rating_avg) : null,
      }))
      .sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name, "ar")),
    zones: (zones ?? []).map((z) => ({
      id: z.id,
      slug: z.slug,
      nameAr: z.name_ar,
      nameEn: z.name_en,
      baseFee: z.base_delivery_fee,
      perKmFee: z.per_km_fee,
      isActive: z.is_active,
    })),
  };
}
