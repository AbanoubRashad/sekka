"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CourierResult = { ok: true } | { ok: false; error: "taken" | "busy" | "code" | "failed" };

export type AvailableOrder = {
  id: string;
  number: number;
  status: string;
  placed_at: string;
  total: number;
  payment_method: string;
  payout: number;
  restaurant_ar: string;
  restaurant_en: string;
  zone_ar: string | null;
  zone_en: string | null;
  trip_m: number;
  pickup_m: number | null;
  items: number;
};

export async function setOnline(online: boolean): Promise<CourierResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "failed" };
  const { data, error } = await supabase
    .from("couriers")
    .update({ is_online: Boolean(online) })
    .eq("user_id", user.id)
    .select("id");
  return error || !data?.length ? { ok: false, error: "failed" } : { ok: true };
}

/** Orders an online courier can take right now (empty when offline or busy). */
export async function fetchAvailable(): Promise<AvailableOrder[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("available_orders");
  if (error || !Array.isArray(data)) return [];
  return data as unknown as AvailableOrder[];
}

export async function claimOrder(orderId: string): Promise<CourierResult> {
  if (!z.uuid().safeParse(orderId).success) return { ok: false, error: "failed" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("claim_order", { p_order_id: orderId });
  if (!error) return { ok: true };
  if (error.message.includes("already taken")) return { ok: false, error: "taken" };
  if (error.message.includes("current delivery")) return { ok: false, error: "busy" };
  return { ok: false, error: "failed" };
}

const stepSchema = z.discriminatedUnion("to", [
  z.object({ orderId: z.uuid(), to: z.literal("picked_up") }),
  z.object({ orderId: z.uuid(), to: z.literal("delivered"), code: z.string().regex(/^\d{4}$/) }),
]);

export async function courierStep(input: z.infer<typeof stepSchema>): Promise<CourierResult> {
  const parsed = stepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: input.to === "delivered" ? "code" : "failed" };
  const p = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("transition_order", {
    p_order_id: p.orderId,
    p_to: p.to,
    p_payload: p.to === "delivered" ? { delivery_code: p.code } : {},
  });
  if (!error) return { ok: true };
  if (error.message.includes("delivery code")) return { ok: false, error: "code" };
  return { ok: false, error: "failed" };
}

const locationSchema = z.object({
  lat: z.number().min(22).max(32),
  lng: z.number().min(24).max(37),
  heading: z.number().min(0).max(360).nullable().optional(),
  speed: z.number().min(0).max(80).nullable().optional(),
});

export async function reportLocation(input: z.infer<typeof locationSchema>): Promise<boolean> {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) return false;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("report_location", {
    p_lat: parsed.data.lat,
    p_lng: parsed.data.lng,
    p_heading: parsed.data.heading ?? undefined,
    p_speed: parsed.data.speed ?? undefined,
  });
  return !error;
}
