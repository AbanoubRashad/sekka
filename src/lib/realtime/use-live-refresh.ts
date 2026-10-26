"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type LiveSource = {
  table: string;
  event: "INSERT" | "UPDATE" | "DELETE" | "*";
  /** PostgREST-style filter, e.g. `restaurant_id=eq.<uuid>`. */
  filter?: string;
};

type Payload = RealtimePostgresChangesPayload<Record<string, unknown>>;

/**
 * Subscribes to Postgres changes (RLS applies with the user's token) and
 * refreshes the current route when any of them fire. `onChange` runs first,
 * e.g. to play a sound for a new order.
 */
export function useLiveRefresh(
  key: string,
  sources: LiveSource[],
  onChange?: (source: LiveSource, payload: Payload) => void,
  { refresh = true }: { refresh?: boolean } = {},
) {
  const router = useRouter();
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const signature = JSON.stringify(sources);

  useEffect(() => {
    const list = JSON.parse(signature) as LiveSource[];
    if (!list.length) return;
    const supabase = createSupabaseBrowserClient();
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    (async () => {
      // Realtime checks RLS with the user's token, so hand it over before subscribing.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      if (session) await supabase.realtime.setAuth(session.access_token);
      let ch = supabase.channel(key);
      for (const source of list) {
        ch = ch.on(
          "postgres_changes",
          { event: source.event, schema: "public", table: source.table, filter: source.filter },
          (payload: Payload) => {
            onChangeRef.current?.(source, payload);
            if (refresh) router.refresh();
          },
        );
      }
      channel = ch.subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [key, signature, router, refresh]);
}
