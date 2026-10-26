"use client";

import { useLiveRefresh } from "@/lib/realtime/use-live-refresh";

/** Refreshes the admin overview when any order changes. */
export function AdminLive() {
  useLiveRefresh("admin-orders", [{ table: "orders", event: "*" }]);
  return null;
}
