/**
 * Where the Leaflet maps get their tiles.
 *
 * Default: the public OpenStreetMap server, which is fine for a demo but not
 * meant for production traffic. To switch to hosted tiles, set ONE of:
 *
 *  - `NEXT_PUBLIC_MAPTILER_KEY`  → MapTiler "streets-v2"
 *  - `NEXT_PUBLIC_STADIA_KEY`    → Stadia Maps "osm_bright"
 *  - `NEXT_PUBLIC_MAP_TILES_URL` → any `{z}/{x}/{y}` raster template
 *    (+ optional `NEXT_PUBLIC_MAP_TILES_ATTRIBUTION`, plain HTML)
 *
 * These are browser-visible keys by design (tile requests come from the
 * browser); restrict them to the site's domain in the provider's dashboard.
 */
export type MapTiles = { url: string; attribution: string; maxZoom: number };

const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

type TileEnv = {
  NEXT_PUBLIC_MAPTILER_KEY?: string;
  NEXT_PUBLIC_STADIA_KEY?: string;
  NEXT_PUBLIC_MAP_TILES_URL?: string;
  NEXT_PUBLIC_MAP_TILES_ATTRIBUTION?: string;
};

export function resolveMapTiles(env: TileEnv): MapTiles {
  const custom = env.NEXT_PUBLIC_MAP_TILES_URL?.trim();
  if (custom && /^https:\/\/.+\{z\}.+\{x\}.+\{y\}/.test(custom)) {
    return { url: custom, attribution: env.NEXT_PUBLIC_MAP_TILES_ATTRIBUTION?.trim() || OSM, maxZoom: 19 };
  }
  const maptiler = env.NEXT_PUBLIC_MAPTILER_KEY?.trim();
  if (maptiler) {
    return {
      url: `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${encodeURIComponent(maptiler)}`,
      attribution: `&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> ${OSM}`,
      maxZoom: 20,
    };
  }
  const stadia = env.NEXT_PUBLIC_STADIA_KEY?.trim();
  if (stadia) {
    return {
      url: `https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.png?api_key=${encodeURIComponent(stadia)}`,
      attribution: `&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> ${OSM}`,
      maxZoom: 20,
    };
  }
  return { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: OSM, maxZoom: 19 };
}

// Each variable is read by its full name so Next.js can inline it in the browser bundle.
export const mapTiles: MapTiles = resolveMapTiles({
  NEXT_PUBLIC_MAPTILER_KEY: process.env.NEXT_PUBLIC_MAPTILER_KEY,
  NEXT_PUBLIC_STADIA_KEY: process.env.NEXT_PUBLIC_STADIA_KEY,
  NEXT_PUBLIC_MAP_TILES_URL: process.env.NEXT_PUBLIC_MAP_TILES_URL,
  NEXT_PUBLIC_MAP_TILES_ATTRIBUTION: process.env.NEXT_PUBLIC_MAP_TILES_ATTRIBUTION,
});
