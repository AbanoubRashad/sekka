"use server";

import { redirect } from "next/navigation";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import type { Database } from "@/types/db.types";
import { createSupabaseServerClient, supabaseEnv } from "@/lib/supabase/server";
import { DEMO_ACCOUNTS, DEMO_COURIERS, DEMO_PASSWORD, DEMO_RESTAURANT_SLUG } from "@/lib/auth/demo-accounts";

/*
 * The automatic demo plays the restaurant and the courier for the visitor,
 * using the real demo accounts and the same RPCs and RLS as the app. Nothing
 * here bypasses security: each step signs in as that role with a throwaway,
 * cookie-less client.
 */

type Db = SupabaseClient<Database>;
type CourierEmail = (typeof DEMO_COURIERS)[number];

async function signedIn(email: string): Promise<Db | null> {
  const env = supabaseEnv();
  if (!env) return null;
  const client = createClient<Database>(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password: DEMO_PASSWORD });
  return error ? null : client;
}

/** Sign in as the demo customer, order a fixed basket and open the tracking page. */
export async function startDemo(form: FormData) {
  const locale = String(form.get("locale"));
  if (!isLocale(locale)) redirect("/");
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
    email: DEMO_ACCOUNTS.customer,
    password: DEMO_PASSWORD,
  });
  if (authError || !auth.user) redirect(`/${locale}/demo?error=auth`);

  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("id")
    .eq("slug", DEMO_RESTAURANT_SLUG)
    .single();
  const [{ data: address }, { data: items }] = await Promise.all([
    supabase
      .from("addresses")
      .select("id")
      .eq("user_id", auth.user.id)
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("menu_items")
      .select("id, option_groups(id)")
      .eq("restaurant_id", restaurant?.id ?? "")
      .eq("is_available", true)
      .order("is_popular", { ascending: false })
      .order("sort"),
  ]);
  // Items without option groups keep the demo basket valid without choices.
  const simple = (items ?? []).filter((i) => i.option_groups.length === 0).slice(0, 2);
  if (!restaurant || !address || simple.length === 0) redirect(`/${locale}/demo?error=data`);

  const { data, error } = await supabase.rpc("place_order", {
    p_input: {
      restaurant_id: restaurant.id,
      address_id: address.id,
      payment_method: "cash",
      idempotency_key: crypto.randomUUID(),
      items: simple.map((i, n) => ({ menu_item_id: i.id, quantity: n === 0 ? 2 : 1 })),
    },
  });
  const orderId = (data as { order_id?: string } | null)?.order_id;
  if (error || !orderId) redirect(`/${locale}/demo?error=order`);
  redirect(`/${locale}/orders/${orderId}?demo=1`);
}

export type DemoStep = {
  status: string;
  done: boolean;
  courier: CourierEmail | null;
  actor: "restaurant" | "courier" | null;
};

const stepSchema = z.object({
  orderId: z.uuid(),
  courier: z.enum(DEMO_COURIERS).nullable(),
});

/**
 * Moves the visitor's own demo order one step forward. Called by the order
 * page every few seconds while `?demo=1` is on.
 */
export async function advanceDemo(input: z.infer<typeof stepSchema>): Promise<DemoStep> {
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return { status: "error", done: true, courier: null, actor: null };
  const { orderId } = parsed.data;
  let courier: CourierEmail | null = parsed.data.courier;

  // Only the order's customer can drive it (RLS hides other people's orders).
  const me = await createSupabaseServerClient();
  const { data: order } = await me
    .from("orders")
    .select("id, status, courier_id")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { status: "error", done: true, courier: null, actor: null };

  const step = (status: string, actor: DemoStep["actor"]): DemoStep => ({
    status,
    done: status === "delivered" || status === "cancelled",
    courier,
    actor,
  });
  if (order.status === "delivered" || order.status === "cancelled") return step(order.status, null);

  // After a reload the page no longer knows which demo courier took the order.
  if (order.courier_id && !courier) courier = await findCourier(orderId);
  const partner = () => signedIn(DEMO_ACCOUNTS.partner);

  switch (order.status) {
    case "placed": {
      const p = await partner();
      await p?.rpc("transition_order", {
        p_order_id: orderId,
        p_to: "accepted",
        p_payload: { prep_minutes: 10 },
      });
      return step("accepted", "restaurant");
    }
    case "accepted": {
      if (!order.courier_id) {
        courier = await assignCourier(orderId);
        await approach(courier, me, orderId, 1);
        return step("accepted", "courier");
      }
      const p = await partner();
      await p?.rpc("transition_order", { p_order_id: orderId, p_to: "preparing" });
      await approach(courier, me, orderId, 0.55);
      return step("preparing", "restaurant");
    }
    case "preparing": {
      if (!order.courier_id) courier = await assignCourier(orderId);
      const p = await partner();
      await p?.rpc("transition_order", { p_order_id: orderId, p_to: "ready" });
      await approach(courier, me, orderId, 0.2);
      return step("ready", "restaurant");
    }
    case "ready": {
      if (!order.courier_id) courier = await assignCourier(orderId);
      if (!courier) return step("ready", null);
      const [c, track] = await Promise.all([signedIn(courier), tracking(me, orderId)]);
      if (c && track) {
        await c.rpc("report_location", { p_lat: track.pickup.lat, p_lng: track.pickup.lng });
        await c.rpc("transition_order", { p_order_id: orderId, p_to: "picked_up" });
      }
      return step("picked_up", "courier");
    }
    case "picked_up": {
      if (!courier) return step("picked_up", null);
      const [c, track] = await Promise.all([signedIn(courier), tracking(me, orderId)]);
      if (!c || !track) return step("picked_up", null);
      const from =
        track.courier && track.courier.lat !== null && track.courier.lng !== null
          ? { lat: track.courier.lat, lng: track.courier.lng }
          : track.pickup;
      const to = track.dropoff;
      const remaining = Math.hypot((to.lat - from.lat) * 111_000, (to.lng - from.lng) * 96_000);
      if (remaining < 40) {
        const { data: code } = await me.rpc("order_delivery_code", { p_order_id: orderId });
        await c.rpc("transition_order", {
          p_order_id: orderId,
          p_to: "delivered",
          p_payload: { delivery_code: code ?? "" },
        });
        return step("delivered", "courier");
      }
      // ~70 m per tick (a ride the visitor can follow), never overshooting the door.
      const k = Math.min(1, 70 / remaining);
      await c.rpc("report_location", {
        p_lat: from.lat + (to.lat - from.lat) * k,
        p_lng: from.lng + (to.lng - from.lng) * k,
        p_speed: 8,
      });
      return step("picked_up", "courier");
    }
    default:
      return step(order.status, null);
  }
}

type Track = {
  pickup: { lat: number; lng: number };
  dropoff: { lat: number; lng: number };
  courier: { lat: number | null; lng: number | null } | null;
};

async function tracking(client: Db, orderId: string): Promise<Track | null> {
  const { data } = await client.rpc("order_tracking", { p_order_id: orderId });
  return (data as unknown as Track | null) ?? null;
}

/**
 * Puts the demo courier on the way to the restaurant: `share` = 1 is ~1.5 km
 * out, 0 is at the door. Gives the map something to show before pickup.
 */
async function approach(courier: CourierEmail | null, me: Db, orderId: string, share: number) {
  if (!courier) return;
  const [c, track] = await Promise.all([signedIn(courier), tracking(me, orderId)]);
  if (!c || !track) return;
  await c.rpc("report_location", {
    p_lat: track.pickup.lat + 0.011 * share,
    p_lng: track.pickup.lng + 0.009 * share,
    p_speed: 8,
  });
}

/** First demo courier that can go online and win the claim. */
async function assignCourier(orderId: string): Promise<CourierEmail | null> {
  for (const email of DEMO_COURIERS) {
    const c = await signedIn(email);
    if (!c) continue;
    const {
      data: { user },
    } = await c.auth.getUser();
    await c
      .from("couriers")
      .update({ is_online: true })
      .eq("user_id", user?.id ?? "");
    const { error } = await c.rpc("claim_order", { p_order_id: orderId });
    if (!error) return email;
    if (error.message.includes("already taken")) return findCourier(orderId);
  }
  return null;
}

/** Which demo courier has this order as their active delivery. */
async function findCourier(orderId: string): Promise<CourierEmail | null> {
  for (const email of DEMO_COURIERS) {
    const c = await signedIn(email);
    if (!c) continue;
    const { data } = await c.from("couriers").select("active_order_id").maybeSingle();
    if (data?.active_order_id === orderId) return email;
  }
  return null;
}
