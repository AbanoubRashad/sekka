"use client";

import { useCallback, useState } from "react";
import { Bike, Search } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { DeliveryMap, distanceMeters, type Point } from "@/components/tracking/delivery-map";
import { useLiveRefresh } from "@/lib/realtime/use-live-refresh";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";

export type TrackingData = {
  pickup: Point & { name_ar: string; name_en: string };
  dropoff: Point;
  courier: {
    name: string;
    vehicle: "motorbike" | "bicycle" | "car";
    plate: string | null;
    lat: number | null;
    lng: number | null;
  } | null;
};

type Props = {
  orderId: string;
  status: string;
  tracking: TrackingData;
  locale: Locale;
  t: Dictionary["tracking"];
  addressLabel: string;
};

/** Average city speed for the ETA (≈ 22 km/h on a motorbike in Giza traffic). */
const METERS_PER_MINUTE = 370;

/**
 * Map + courier status on the customer's order page. New courier positions
 * arrive over Realtime (RLS lets the customer read their order's trail) and
 * move the marker without reloading the page.
 */
export function OrderTracking({ orderId, status, tracking, locale, t, addressLabel }: Props) {
  const [live, setLive] = useState<Point | null>(null);
  const onChange = useCallback((_: unknown, payload: { new: Record<string, unknown> }) => {
    const loc = parsePoint(payload.new.location);
    if (loc) setLive(loc);
  }, []);
  useLiveRefresh(
    `track-${orderId}`,
    [{ table: "courier_locations", event: "INSERT", filter: `order_id=eq.${orderId}` }],
    onChange,
    { refresh: false },
  );

  const c = tracking.courier;
  const courierPoint = live ?? (c && c.lat !== null && c.lng !== null ? { lat: c.lat, lng: c.lng } : null);
  const name = c?.name || t.courierFallback;
  const restaurant = locale === "ar" ? tracking.pickup.name_ar : tracking.pickup.name_en;

  let headline: string;
  let eta: string | null = null;
  if (!c) {
    headline = t.waitingCourier;
  } else if (status === "picked_up") {
    headline = fill(t.courierOnWay, { name });
    if (courierPoint) {
      const minutes = Math.max(
        1,
        Math.round(distanceMeters(courierPoint, tracking.dropoff) / METERS_PER_MINUTE) + 1,
      );
      eta = fill(t.eta, { n: formatNumber(minutes, locale) });
    }
  } else {
    headline = fill(t.courierAssigned, { name });
  }

  return (
    <section
      aria-labelledby="map-title"
      className="flex flex-col gap-3 rounded-card border-2 border-line bg-card p-5"
    >
      <h2 id="map-title" className="text-xl font-extrabold">
        {t.mapTitle}
      </h2>
      <div
        className="flex items-center gap-3 rounded-button bg-mint-soft p-3"
        role="status"
        aria-live="polite"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-violet text-mint">
          {c ? (
            <Bike aria-hidden="true" className="size-5" />
          ) : (
            <Search aria-hidden="true" className="size-5" />
          )}
        </span>
        <span className="flex flex-col">
          <span className="font-extrabold">{headline}</span>
          <span className="text-sm text-muted">
            {[c ? t.vehicle[c.vehicle] : null, c?.plate, eta].filter(Boolean).join(" · ")}
          </span>
        </span>
      </div>
      <DeliveryMap
        pickup={tracking.pickup}
        dropoff={tracking.dropoff}
        courier={courierPoint}
        labels={{
          pickup: `${t.restaurant}: ${restaurant}`,
          dropoff: `${t.you}: ${addressLabel}`,
          courier: name,
        }}
        className="h-72"
      />
    </section>
  );
}

/**
 * Realtime sends PostGIS geography as EWKB hex (SRID 4326 point). Decode the
 * two doubles; returns null for anything unexpected.
 */
export function parsePoint(value: unknown): Point | null {
  if (typeof value !== "string" || value.length < 42) return null;
  try {
    const bytes = new Uint8Array(value.match(/../g)!.map((h) => parseInt(h, 16)));
    const view = new DataView(bytes.buffer);
    const little = bytes[0] === 1;
    const type = view.getUint32(1, little);
    const hasSrid = (type & 0x20000000) !== 0;
    const offset = 5 + (hasSrid ? 4 : 0);
    const lng = view.getFloat64(offset, little);
    const lat = view.getFloat64(offset + 8, little);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}
