"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { restaurantTag } from "@/lib/catalog";

export type AdminResult = { ok: true } | { ok: false; error: string };

const statusSchema = z.object({
  restaurantId: z.uuid(),
  status: z.enum(["pending", "approved", "suspended"]),
});

/** Approve, suspend or reinstate a restaurant. The function itself checks the caller is an admin. */
export async function setRestaurantStatus(input: z.infer<typeof statusSchema>): Promise<AdminResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_restaurant_status", {
    p_restaurant_id: parsed.data.restaurantId,
    p_status: parsed.data.status,
  });
  if (error) return { ok: false, error: error.code ?? "failed" };
  const { data } = await supabase
    .from("restaurants")
    .select("slug")
    .eq("id", parsed.data.restaurantId)
    .maybeSingle();
  // a suspended restaurant's page disappears right away (and comes back when reinstated)
  if (data) updateTag(restaurantTag(data.slug));
  return { ok: true };
}

const courierStatusSchema = z.object({
  courierId: z.uuid(),
  status: z.enum(["pending", "approved", "suspended"]),
});

/** Approve, suspend or reinstate a courier; suspending also takes them offline. */
export async function setCourierStatus(input: z.infer<typeof courierStatusSchema>): Promise<AdminResult> {
  const parsed = courierStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_set_courier_status", {
    p_courier_id: parsed.data.courierId,
    p_status: parsed.data.status,
  });
  return error ? { ok: false, error: error.code ?? "failed" } : { ok: true };
}

const zoneSchema = z.object({
  id: z.uuid(),
  nameAr: z.string().trim().min(1).max(60),
  nameEn: z.string().trim().min(1).max(60),
  /** piasters */
  baseFee: z.number().int().min(0).max(20_000),
  perKmFee: z.number().int().min(0).max(5_000),
  isActive: z.boolean(),
});
export type ZoneInput = z.infer<typeof zoneSchema>;

/** Zone names, fees and on/off. RLS + column grants limit this to admins and these columns. */
export async function saveZone(input: ZoneInput): Promise<AdminResult> {
  const parsed = zoneSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const z = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("zones")
    .update({
      name_ar: z.nameAr,
      name_en: z.nameEn,
      base_delivery_fee: z.baseFee,
      per_km_fee: z.perKmFee,
      is_active: z.isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("id", z.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: error?.code ?? "not_found" };
  return { ok: true };
}
