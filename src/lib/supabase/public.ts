import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db.types";
import { supabaseEnv } from "@/lib/supabase/server";

/**
 * Anonymous, cookie-less client for public reads inside `"use cache"` functions
 * (cookies can't be read there). RLS applies exactly as for a signed-out visitor.
 * Returns null when Supabase isn't configured, so callers can fall back to the sample catalog.
 */
export function createSupabasePublicClient() {
  const env = supabaseEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Public URL prefix of the menu photos bucket (also allowed in next.config images). */
export const MENU_IMAGES_BUCKET = "menu-images";
