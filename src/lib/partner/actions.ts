"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

const transitionSchema = z.discriminatedUnion("to", [
  z.object({ orderId: z.uuid(), to: z.literal("accepted"), prepMinutes: z.number().int().min(5).max(90) }),
  z.object({ orderId: z.uuid(), to: z.literal("preparing") }),
  z.object({ orderId: z.uuid(), to: z.literal("ready") }),
  z.object({ orderId: z.uuid(), to: z.literal("cancelled"), reason: z.string().trim().min(1).max(120) }),
]);

/**
 * Moves one of the restaurant's orders forward. `transition_order` checks
 * ownership and the allowed transitions, so this only shapes the payload.
 */
export async function partnerTransition(input: z.infer<typeof transitionSchema>): Promise<ActionResult> {
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const p = parsed.data;
  const payload =
    p.to === "accepted"
      ? { prep_minutes: p.prepMinutes }
      : p.to === "cancelled"
        ? { cancel_reason: p.reason }
        : {};
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("transition_order", {
    p_order_id: p.orderId,
    p_to: p.to,
    p_payload: payload,
  });
  return error ? { ok: false, error: error.code ?? "failed" } : { ok: true };
}

const openSchema = z.object({ restaurantId: z.uuid(), open: z.boolean() });

/** Open or close the restaurant (column rights only allow `is_open` & co). */
export async function setRestaurantOpen(input: z.infer<typeof openSchema>): Promise<ActionResult> {
  const parsed = openSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("restaurants")
    .update({ is_open: parsed.data.open })
    .eq("id", parsed.data.restaurantId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: error?.code ?? "not_found" };
  return { ok: true };
}

const availabilitySchema = z.object({ itemId: z.uuid(), available: z.boolean() });

/** Mark a menu item sold out (or back in stock). RLS limits this to the owner. */
export async function setItemAvailability(input: z.infer<typeof availabilitySchema>): Promise<ActionResult> {
  const parsed = availabilitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("menu_items")
    .update({ is_available: parsed.data.available })
    .eq("id", parsed.data.itemId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: error?.code ?? "not_found" };
  return { ok: true };
}
