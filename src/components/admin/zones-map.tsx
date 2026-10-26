"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Rectangle } from "leaflet";
import "leaflet/dist/leaflet.css";
import { zones as zoneShapes } from "@/lib/zones";

type ZoneState = { slug: string; label: string; isActive: boolean };

/**
 * All delivery zones on one map: active ones in mint, switched-off ones in pink,
 * the selected one outlined. Clicking a zone selects it.
 */
export function ZonesMap({
  zones,
  selected,
  onSelect,
  label,
}: {
  zones: ZoneState[];
  selected: string | null;
  onSelect: (slug: string) => void;
  label: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const shapes = useRef(new Map<string, Rectangle>());
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Create the map and the rectangles once; styles are synced below.
  useEffect(() => {
    let cancelled = false;
    const rects = shapes.current;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current || map.current) return;
      const m = L.map(container.current, { zoomControl: true, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const bounds = L.latLngBounds([]);
      for (const z of zoneShapes) {
        const [w, s, e, n] = z.bbox;
        const rect = L.rectangle([
          [s, w],
          [n, e],
        ]).addTo(m);
        rect.on("click", () => onSelectRef.current(z.slug));
        rects.set(z.slug, rect);
        bounds.extend(rect.getBounds());
      }
      m.fitBounds(bounds, { padding: [16, 16] });
      map.current = m;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      rects.clear();
    };
  }, []);

  // Colour and tooltip per zone state.
  useEffect(() => {
    if (!ready) return;
    for (const z of zones) {
      const rect = shapes.current.get(z.slug);
      if (!rect) continue;
      const isSelected = z.slug === selected;
      rect.setStyle({
        color: "#1f1147",
        weight: isSelected ? 4 : 2,
        dashArray: z.isActive ? undefined : "6 6",
        fillColor: z.isActive ? "#8af0c8" : "#ff4f9a",
        fillOpacity: isSelected ? 0.4 : 0.18,
      });
      rect.unbindTooltip().bindTooltip(z.label, { permanent: true, direction: "center" });
    }
  }, [ready, zones, selected]);

  return (
    <div
      ref={container}
      role="img"
      aria-label={label}
      className="h-80 w-full overflow-hidden rounded-card border-2 border-line bg-mint-soft lg:h-full lg:min-h-[28rem]"
    />
  );
}
