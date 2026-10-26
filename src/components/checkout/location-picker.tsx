"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { zoneAt, zones } from "@/lib/zones";

export type LatLng = { lat: number; lng: number };

type LocationPickerProps = {
  value: LatLng;
  onChange: (point: LatLng) => void;
  labels: { hint: string; useLocation: string; locating: string; outside: string; denied: string };
};

const PIN_HTML = `<svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true">
  <path d="M18 45s15-15.2 15-27A15 15 0 0 0 3 18c0 11.8 15 27 15 27Z" fill="#1f1147" stroke="#fff3b0" stroke-width="2.5"/>
  <circle cx="18" cy="18" r="6" fill="#8af0c8"/>
</svg>`;

/**
 * Map with a draggable pin for the exact delivery spot. Leaflet touches
 * `window`, so it is loaded on the client after mount. Zones are drawn so the
 * customer can see where we deliver.
 */
export function LocationPicker({ value, onChange, labels }: LocationPickerProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current || map.current) return;
      const m = L.map(container.current, { zoomControl: true, attributionControl: true }).setView(
        [value.lat, value.lng],
        15,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      for (const z of zones) {
        const [w, s, e, n] = z.bbox;
        L.rectangle(
          [
            [s, w],
            [n, e],
          ],
          { color: "#1f1147", weight: 2, dashArray: "6 6", fillColor: "#8af0c8", fillOpacity: 0.12 },
        ).addTo(m);
      }
      const icon = L.divIcon({ html: PIN_HTML, className: "", iconSize: [36, 46], iconAnchor: [18, 45] });
      const pin = L.marker([value.lat, value.lng], { draggable: true, icon, autoPan: true }).addTo(m);
      pin.on("dragend", () => {
        const p = pin.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      m.on("click", (event) => {
        pin.setLatLng(event.latlng);
        onChangeRef.current({ lat: event.latlng.lat, lng: event.latlng.lng });
      });
      map.current = m;
      marker.current = pin;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is created once; `value` changes are synced below
  }, []);

  // Keep the pin in sync when the value changes from outside (e.g. the area select).
  useEffect(() => {
    const pin = marker.current;
    if (!pin || !map.current) return;
    const current = pin.getLatLng();
    if (Math.abs(current.lat - value.lat) > 1e-7 || Math.abs(current.lng - value.lng) > 1e-7) {
      pin.setLatLng([value.lat, value.lng]);
      map.current.setView([value.lat, value.lng], map.current.getZoom());
    }
  }, [value.lat, value.lng]);

  function locate() {
    if (!("geolocation" in navigator)) return setDenied(true);
    setLocating(true);
    setDenied(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        onChange({ lat: coords.latitude, lng: coords.longitude });
        map.current?.setZoom(17);
      },
      () => {
        setLocating(false);
        setDenied(true);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const outside = !zoneAt(value.lat, value.lng);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">{labels.hint}</p>
        <Button type="button" variant="outline" size="sm" onClick={locate} disabled={locating}>
          <LocateFixed aria-hidden="true" className="size-4" />
          {locating ? labels.locating : labels.useLocation}
        </Button>
      </div>
      <div
        ref={container}
        dir="ltr"
        role="application"
        aria-label={labels.hint}
        className="relative z-0 h-64 overflow-hidden rounded-button border-2 border-line bg-mint-soft"
      />
      <p role="status" className={outside || denied ? "text-sm font-semibold text-pink-ink" : "sr-only"}>
        {denied ? labels.denied : outside ? labels.outside : ""}
      </p>
    </div>
  );
}
