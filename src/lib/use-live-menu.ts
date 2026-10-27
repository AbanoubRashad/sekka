"use client";

import { useEffect, useState } from "react";

export type LiveMenuStatus = { soldOut: Set<string>; isOpen: boolean | null };

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Two tiny public reads straight from PostgREST (anon, RLS applies). Plain
 * `fetch` keeps supabase-js out of the public pages' bundle.
 */
async function fetchStatus(restaurantId: string, signal: AbortSignal): Promise<LiveMenuStatus | null> {
  if (!URL || !KEY) return null;
  const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
  const id = encodeURIComponent(restaurantId);
  const [items, open] = await Promise.all([
    fetch(`${URL}/rest/v1/menu_items?select=id&restaurant_id=eq.${id}&is_available=eq.false`, {
      headers,
      signal,
    }),
    fetch(`${URL}/rest/v1/rpc/restaurant_open_now`, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_restaurant_id: restaurantId }),
      signal,
    }),
  ]);
  if (!items.ok || !open.ok) return null;
  const soldOut = (await items.json()) as { id: string }[];
  const isOpen = (await open.json()) as unknown;
  return { soldOut: new Set(soldOut.map((i) => i.id)), isOpen: typeof isOpen === "boolean" ? isOpen : null };
}

/**
 * The restaurant page is prerendered; this overlays what changes during the
 * day (sold-out items, open/closed). Refreshes when the tab regains focus,
 * at most once every 30 s.
 */
export function useLiveMenu(restaurantId: string): LiveMenuStatus {
  const [status, setStatus] = useState<LiveMenuStatus>({ soldOut: new Set(), isOpen: null });

  useEffect(() => {
    const controller = new AbortController();
    let last = 0;
    const load = async () => {
      if (Date.now() - last < 30_000) return;
      last = Date.now();
      try {
        const next = await fetchStatus(restaurantId, controller.signal);
        if (next) setStatus(next);
      } catch {
        // Offline or aborted: keep showing the prerendered menu.
      }
    };
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.removeEventListener("focus", onFocus);
    };
  }, [restaurantId]);

  return status;
}
