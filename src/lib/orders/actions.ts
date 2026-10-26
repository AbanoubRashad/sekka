"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { mapOrderError, type OrderError, type PromoError } from "./errors";

const placeOrderSchema = z.object({
  restaurantId: z.uuid(),
  addressId: z.uuid(),
  paymentMethod: z.enum(["cash", "card", "wallet"]),
  idempotencyKey: z.string().min(8).max(64),
  locale: z.enum(["ar", "en"]),
  promoCode: z.string().trim().max(32).optional(),
  items: z
    .array(
      z.object({
        itemId: z.uuid(),
        quantity: z.number().int().min(1).max(20),
        optionIds: z.array(z.uuid()).max(20),
        notes: z.string().max(140),
      }),
    )
    .min(1)
    .max(50),
});

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type PlaceOrderResult = { ok: true; orderId: string } | { ok: false; error: OrderError };

/** Sends ids and quantities to `place_order`; the database reprices everything. */
export async function placeOrderAction(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_input: {
      restaurant_id: d.restaurantId,
      address_id: d.addressId,
      payment_method: d.paymentMethod,
      idempotency_key: d.idempotencyKey,
      locale: d.locale,
      ...(d.promoCode ? { promo_code: d.promoCode } : {}),
      items: d.items.map((i) => ({
        menu_item_id: i.itemId,
        quantity: i.quantity,
        option_ids: i.optionIds,
        notes: i.notes,
      })),
    },
  });
  if (error) return { ok: false, error: mapOrderError(error.code, error.message) };
  const orderId = (data as { order_id?: string } | null)?.order_id;
  return orderId ? { ok: true, orderId } : { ok: false, error: "failed" };
}

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40),
  zoneSlug: z.string().min(1).max(40),
  building: z.string().trim().max(120),
  floor: z.string().trim().max(20),
  apartment: z.string().trim().max(20),
  landmark: z.string().trim().max(120),
  // Pin from the map; optional so the area centre is used when the map didn't load.
  lat: z.number().min(22).max(32).optional(),
  lng: z.number().min(24).max(37).optional(),
});

export type AddAddressResult = { ok: true; addressId: string } | { ok: false };

export async function addAddressAction(input: z.infer<typeof addressSchema>): Promise<AddAddressResult> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const a = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("add_address", {
    p_input: {
      label: a.label,
      zone_slug: a.zoneSlug,
      building: a.building,
      floor: a.floor,
      apartment: a.apartment,
      landmark: a.landmark,
      ...(a.lat !== undefined && a.lng !== undefined ? { lat: a.lat, lng: a.lng } : {}),
    },
  });
  if (error || !data) return { ok: false };
  return { ok: true, addressId: data.id };
}

const quoteSchema = z.object({ restaurantId: z.uuid(), addressId: z.uuid() });
export type QuoteResult = { ok: true; fee: number; inZone: boolean } | { ok: false };

/** Exact delivery fee for the chosen address, shown before the order is placed. */
export async function quoteDeliveryAction(input: z.infer<typeof quoteSchema>): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("delivery_quote", {
    p_restaurant_id: parsed.data.restaurantId,
    p_address_id: parsed.data.addressId,
  });
  if (error || !data) return { ok: false };
  const q = data as unknown as { fee: number; in_zone: boolean };
  return { ok: true, fee: q.fee, inZone: q.in_zone };
}

const promoSchema = z.object({
  code: z.string().trim().min(1).max(32),
  subtotal: z.number().int().min(0),
  deliveryFee: z.number().int().min(0),
});
export type PromoResult =
  { ok: true; code: string; discount: number } | { ok: false; error: PromoError | "auth" | "failed" };

/** Preview of a promo code at checkout; place_order applies it again with the real prices. */
export async function checkPromoAction(input: z.infer<typeof promoSchema>): Promise<PromoResult> {
  const parsed = promoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "promo_invalid" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("check_promo", {
    p_code: parsed.data.code,
    p_subtotal: parsed.data.subtotal,
    p_delivery_fee: parsed.data.deliveryFee,
  });
  if (error || !data) {
    const mapped = mapOrderError(error?.code, error?.message ?? "");
    return {
      ok: false,
      error: mapped.startsWith("promo") || mapped === "auth" ? (mapped as PromoError | "auth") : "failed",
    };
  }
  const p = data as unknown as { code: string; discount: number };
  return { ok: true, code: p.code, discount: p.discount };
}

const rateSchema = z.object({
  orderId: z.uuid(),
  restaurantStars: z.number().int().min(1).max(5),
  courierStars: z.number().int().min(1).max(5).optional(),
  comment: z.string().trim().max(500),
});
export type RateResult = { ok: true } | { ok: false; error: "already" | "failed" };

export async function rateOrderAction(input: z.infer<typeof rateSchema>): Promise<RateResult> {
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "failed" };
  const r = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("rate_order", {
    p_order_id: r.orderId,
    p_restaurant_stars: r.restaurantStars,
    ...(r.courierStars ? { p_courier_stars: r.courierStars } : {}),
    ...(r.comment ? { p_comment: r.comment } : {}),
  });
  if (error) return { ok: false, error: error.code === "23505" ? "already" : "failed" };
  return { ok: true };
}
