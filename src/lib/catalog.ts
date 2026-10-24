import "server-only";
import { sampleCuisines, sampleRestaurants, type SampleRestaurant } from "@/lib/sample-catalog";

/**
 * Catalog reads used by the customer pages.
 * For now they come from the static sample catalog; in the database step these
 * become Supabase queries (anon key, RLS) with the same return shapes.
 */
export type RestaurantDetail = SampleRestaurant;

export async function getCuisines() {
  return sampleCuisines;
}

export async function getRestaurants() {
  return sampleRestaurants;
}

export async function getRestaurantSlugs(): Promise<string[]> {
  return sampleRestaurants.map((r) => r.slug);
}

export async function getRestaurantBySlug(slug: string): Promise<RestaurantDetail | null> {
  return sampleRestaurants.find((r) => r.slug === slug) ?? null;
}

/** Estimated delivery window in minutes: prep time + a typical ride. */
export function deliveryWindow(r: Pick<RestaurantDetail, "prepMinutes">): [number, number] {
  return [r.prepMinutes + 10, r.prepMinutes + 25];
}
