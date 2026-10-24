"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/db.types";

/** Supabase client for Client Components (acts as the signed-in user, RLS applies). */
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
