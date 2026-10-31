"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { restaurantTag } from "@/lib/catalog";
import { MENU_IMAGES_BUCKET } from "@/lib/supabase/public";
import { menuPhotoObjectPath } from "@/lib/partner/photo-path";
import { optionGroupsSchema, planOptionChanges } from "@/lib/partner/option-plan";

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

// ---------- menu editor ----------
// RLS limits every write to the restaurant's owner; a trigger keeps items inside that
// restaurant's categories, and a check constraint limits photo URLs to our bucket.

/** Expire the customer restaurant page so it shows the edit on the next visit. */
async function expireRestaurantPage(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  restaurantId: string,
) {
  const { data } = await supabase.from("restaurants").select("slug").eq("id", restaurantId).maybeSingle();
  if (data) updateTag(restaurantTag(data.slug));
}

/**
 * Remove a photo from the bucket once no menu item points at it. Best effort: a leftover file
 * only costs storage, so a failure here never fails the edit itself.
 */
async function removeUnusedPhoto(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  url: string | null | undefined,
) {
  const path = menuPhotoObjectPath(url);
  if (!path || !url) return;
  const { count } = await supabase
    .from("menu_items")
    .select("id", { count: "exact", head: true })
    .eq("image_path", url);
  if (count === 0) await supabase.storage.from(MENU_IMAGES_BUCKET).remove([path]);
}

const text = (max: number) => z.string().trim().max(max);
const imagePath = z
  .string()
  .regex(
    /^(\/sample\/[a-z0-9/_-]+\.(webp|jpg|png)|https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/menu-images\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+)$/,
  )
  .nullable();

const itemSchema = z.object({
  id: z.uuid().optional(),
  restaurantId: z.uuid(),
  categoryId: z.uuid(),
  nameAr: text(80).min(1),
  nameEn: text(80).min(1),
  descriptionAr: text(240),
  descriptionEn: text(240),
  /** piasters */
  price: z.number().int().min(0).max(1_000_000),
  popular: z.boolean(),
  image: imagePath,
});
export type MenuItemInput = z.infer<typeof itemSchema>;

export async function saveMenuItem(input: MenuItemInput): Promise<ActionResult> {
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const i = parsed.data;
  const supabase = await createSupabaseServerClient();
  const row = {
    category_id: i.categoryId,
    name_ar: i.nameAr,
    name_en: i.nameEn,
    description_ar: i.descriptionAr || null,
    description_en: i.descriptionEn || null,
    price: i.price,
    is_popular: i.popular,
    image_path: i.image,
  };

  let error;
  let replacedPhoto: string | null = null;
  if (i.id) {
    const { data: before } = await supabase
      .from("menu_items")
      .select("image_path")
      .eq("id", i.id)
      .eq("restaurant_id", i.restaurantId)
      .maybeSingle();
    if (before?.image_path && before.image_path !== i.image) replacedPhoto = before.image_path;
    ({ error } = await supabase
      .from("menu_items")
      .update(row)
      .eq("id", i.id)
      .eq("restaurant_id", i.restaurantId));
  } else {
    // new items go to the end of their category
    const { data: last } = await supabase
      .from("menu_items")
      .select("sort")
      .eq("category_id", i.categoryId)
      .order("sort", { ascending: false })
      .limit(1)
      .maybeSingle();
    ({ error } = await supabase
      .from("menu_items")
      .insert({ ...row, restaurant_id: i.restaurantId, sort: (last?.sort ?? 0) + 1 }));
  }
  if (error) return { ok: false, error: error.code ?? "failed" };
  await Promise.all([
    expireRestaurantPage(supabase, i.restaurantId),
    removeUnusedPhoto(supabase, replacedPhoto),
  ]);
  return { ok: true };
}

const deleteItemSchema = z.object({ id: z.uuid(), restaurantId: z.uuid() });

/** Past orders keep their own copy of the name and price, so deleting is safe. */
export async function deleteMenuItem(input: z.infer<typeof deleteItemSchema>): Promise<ActionResult> {
  const parsed = deleteItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("menu_items")
    .delete()
    .eq("id", parsed.data.id)
    .eq("restaurant_id", parsed.data.restaurantId)
    .select("id, image_path");
  if (error || !data?.length) return { ok: false, error: error?.code ?? "not_found" };
  await Promise.all([
    expireRestaurantPage(supabase, parsed.data.restaurantId),
    removeUnusedPhoto(supabase, data[0].image_path),
  ]);
  return { ok: true };
}

const optionGroupsInput = z.object({ itemId: z.uuid(), restaurantId: z.uuid(), groups: optionGroupsSchema });

/**
 * Replace a dish's option groups (sizes, extras). RLS limits every write to the owner; kept rows
 * keep their ids so carts holding them stay valid, and place_order re-reads every price anyway.
 * Not one transaction: if a write fails half way the editor reloads what was saved.
 */
export async function saveOptionGroups(input: z.infer<typeof optionGroupsInput>): Promise<ActionResult> {
  const parsed = optionGroupsInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { itemId, restaurantId, groups } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: item } = await supabase
    .from("menu_items")
    .select("id, option_groups(id, options(id))")
    .eq("id", itemId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  if (!item) return { ok: false, error: "not_found" };

  const existing = new Map(item.option_groups.map((g) => [g.id, new Set(g.options.map((o) => o.id))]));
  const plan = planOptionChanges(existing, groups);

  for (const g of plan.groups) {
    const row = {
      name_ar: g.input.nameAr,
      name_en: g.input.nameEn,
      min_select: g.input.minSelect,
      max_select: g.input.maxSelect,
    };
    let groupId = g.id;
    if (groupId) {
      const { error } = await supabase.from("option_groups").update(row).eq("id", groupId);
      if (error) return { ok: false, error: error.code ?? "failed" };
    } else {
      const { data, error } = await supabase
        .from("option_groups")
        .insert({ ...row, item_id: itemId })
        .select("id")
        .single();
      if (error) return { ok: false, error: error.code ?? "failed" };
      groupId = data.id;
    }

    const rows = g.options.map(({ id, index }) => {
      const o = g.input.options[index];
      return { id, values: { name_ar: o.nameAr, name_en: o.nameEn, price_delta: o.priceDelta } };
    });
    for (const o of rows.filter((r) => r.id)) {
      const { error } = await supabase.from("options").update(o.values).eq("id", o.id!);
      if (error) return { ok: false, error: error.code ?? "failed" };
    }
    const added = rows.filter((r) => !r.id).map((r) => ({ ...r.values, group_id: groupId }));
    if (added.length) {
      const { error } = await supabase.from("options").insert(added);
      if (error) return { ok: false, error: error.code ?? "failed" };
    }
  }

  if (plan.removeOptions.length) {
    const { error } = await supabase.from("options").delete().in("id", plan.removeOptions);
    if (error) return { ok: false, error: error.code ?? "failed" };
  }
  if (plan.removeGroups.length) {
    const { error } = await supabase.from("option_groups").delete().in("id", plan.removeGroups);
    if (error) return { ok: false, error: error.code ?? "failed" };
  }

  await expireRestaurantPage(supabase, restaurantId);
  return { ok: true };
}

const categorySchema = z.object({
  id: z.uuid().optional(),
  restaurantId: z.uuid(),
  nameAr: text(60).min(1),
  nameEn: text(60).min(1),
});

export async function saveCategory(input: z.infer<typeof categorySchema>): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const c = parsed.data;
  const supabase = await createSupabaseServerClient();
  let error;
  if (c.id) {
    ({ error } = await supabase
      .from("menu_categories")
      .update({ name_ar: c.nameAr, name_en: c.nameEn })
      .eq("id", c.id)
      .eq("restaurant_id", c.restaurantId));
  } else {
    const { data: last } = await supabase
      .from("menu_categories")
      .select("sort")
      .eq("restaurant_id", c.restaurantId)
      .order("sort", { ascending: false })
      .limit(1)
      .maybeSingle();
    ({ error } = await supabase.from("menu_categories").insert({
      restaurant_id: c.restaurantId,
      name_ar: c.nameAr,
      name_en: c.nameEn,
      sort: (last?.sort ?? 0) + 1,
    }));
  }
  if (error) return { ok: false, error: error.code ?? "failed" };
  await expireRestaurantPage(supabase, c.restaurantId);
  return { ok: true };
}

const deleteCategorySchema = z.object({ id: z.uuid(), restaurantId: z.uuid() });

/** Only empty categories can be deleted (deleting would otherwise take its items with it). */
export async function deleteCategory(input: z.infer<typeof deleteCategorySchema>): Promise<ActionResult> {
  const parsed = deleteCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("menu_items")
    .select("id", { count: "exact", head: true })
    .eq("category_id", parsed.data.id);
  if (count) return { ok: false, error: "not_empty" };
  const { data, error } = await supabase
    .from("menu_categories")
    .delete()
    .eq("id", parsed.data.id)
    .eq("restaurant_id", parsed.data.restaurantId)
    .select("id");
  if (error || !data?.length) return { ok: false, error: error?.code ?? "not_found" };
  await expireRestaurantPage(supabase, parsed.data.restaurantId);
  return { ok: true };
}
