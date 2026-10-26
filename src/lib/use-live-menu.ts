"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type LiveMenuStatus = { soldOut: Set<string>; isOpen: boolean | null };

/**
 * The restaurant page is prerendered from the sample catalog; this overlays
 * what can change during the day (sold-out items, open/closed) from the
 * database. Refreshes when the tab regains focus.
 */
export function useLiveMenu(restaurantId: string): LiveMenuStatus {
  const [status, setStatus] = useState<LiveMenuStatus>({ soldOut: new Set(), isOpen: null });

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function load() {
      const [{ data: items }, { data: restaurant }] = await Promise.all([
        supabase.from("menu_items").select("id").eq("restaurant_id", restaurantId).eq("is_available", false),
        supabase.rpc("restaurant_open_now", { p_restaurant_id: restaurantId }),
      ]);
      if (cancelled) return;
      setStatus({
        soldOut: new Set((items ?? []).map((i) => i.id)),
        isOpen: typeof restaurant === "boolean" ? restaurant : null,
      });
    }

    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
    };
  }, [restaurantId]);

  return status;
}
