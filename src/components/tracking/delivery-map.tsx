"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker, Polyline } from "leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";

export type Point = { lat: number; lng: number };

type DeliveryMapProps = {
  pickup: Point;
  dropoff: Point;
  courier?: Point | null;
  labels: { pickup: string; dropoff: string; courier: string };
  className?: string;
};

const pin = (
  fill: string,
  inner: string,
) => `<svg width="34" height="44" viewBox="0 0 36 46" aria-hidden="true">
  <path d="M18 45s15-15.2 15-27A15 15 0 0 0 3 18c0 11.8 15 27 15 27Z" fill="${fill}" stroke="#fff3b0" stroke-width="2.5"/>
  <circle cx="18" cy="18" r="6" fill="${inner}"/></svg>`;

const COURIER_HTML = `<span style="display:flex;width:40px;height:40px;border-radius:9999px;background:#8af0c8;border:3px solid #1f1147;align-items:center;justify-content:center;box-shadow:0 0 0 6px rgba(138,240,200,.35)">
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1f1147" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6h2l3 7.5M5.5 17.5 9 10h6l3.5 7.5M12 10 10 6H7"/></svg></span>`;

/**
 * Pickup, drop-off and (when assigned) the courier. The courier marker glides
 * to new positions instead of jumping. Leaflet is loaded on the client only.
 */
export function DeliveryMap({ pickup, dropoff, courier, labels, className }: DeliveryMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const courierMarker = useRef<Marker | null>(null);
  const trail = useRef<Polyline | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const animation = useRef<number | null>(null);
  const courierRef = useRef<Point | null>(courier ?? null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current || map.current) return;
      leaflet.current = L;
      const m = L.map(container.current, { zoomControl: true, scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const icon = (html: string, size: [number, number], anchor: [number, number]) =>
        L.divIcon({ html, className: "", iconSize: size, iconAnchor: anchor });
      L.marker([pickup.lat, pickup.lng], {
        icon: icon(pin("#1f1147", "#ff4f9a"), [34, 44], [17, 43]),
        title: labels.pickup,
        alt: labels.pickup,
      }).addTo(m);
      L.marker([dropoff.lat, dropoff.lng], {
        icon: icon(pin("#1f1147", "#8af0c8"), [34, 44], [17, 43]),
        title: labels.dropoff,
        alt: labels.dropoff,
      }).addTo(m);
      L.polyline(
        [
          [pickup.lat, pickup.lng],
          [dropoff.lat, dropoff.lng],
        ],
        { color: "#1f1147", weight: 3, dashArray: "8 10", opacity: 0.6 },
      ).addTo(m);
      trail.current = L.polyline([], { color: "#ff4f9a", weight: 4, opacity: 0.8 }).addTo(m);
      m.fitBounds(
        [
          [pickup.lat, pickup.lng],
          [dropoff.lat, dropoff.lng],
        ],
        { padding: [48, 48], maxZoom: 16 },
      );
      map.current = m;
      // Draw the courier if we already know where they are.
      if (courierRef.current) placeCourier(courierRef.current, false);
    })();
    return () => {
      cancelled = true;
      if (animation.current) cancelAnimationFrame(animation.current);
      map.current?.remove();
      map.current = null;
      courierMarker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pickup/drop-off are fixed for an order
  }, []);

  function placeCourier(point: Point, animate: boolean) {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    trail.current?.addLatLng([point.lat, point.lng]);
    if (!courierMarker.current) {
      courierMarker.current = L.marker([point.lat, point.lng], {
        icon: L.divIcon({ html: COURIER_HTML, className: "", iconSize: [40, 40], iconAnchor: [20, 20] }),
        title: labels.courier,
        alt: labels.courier,
        zIndexOffset: 1000,
      }).addTo(m);
      return;
    }
    const marker = courierMarker.current;
    const from = marker.getLatLng();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce) {
      marker.setLatLng([point.lat, point.lng]);
      return;
    }
    if (animation.current) cancelAnimationFrame(animation.current);
    const start = performance.now();
    const duration = 900;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      marker.setLatLng([from.lat + (point.lat - from.lat) * e, from.lng + (point.lng - from.lng) * e]);
      if (k < 1) animation.current = requestAnimationFrame(step);
    };
    animation.current = requestAnimationFrame(step);
  }

  useEffect(() => {
    if (!courier) return;
    courierRef.current = courier;
    placeCourier(courier, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- placeCourier only touches refs
  }, [courier?.lat, courier?.lng]);

  return (
    <div
      ref={container}
      dir="ltr"
      role="img"
      aria-label={`${labels.pickup} → ${labels.dropoff}`}
      className={cn("relative z-0 overflow-hidden rounded-card border-2 border-line bg-mint-soft", className)}
    />
  );
}

/** Straight-line distance in metres (good enough for an ETA estimate). */
export function distanceMeters(a: Point, b: Point): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
