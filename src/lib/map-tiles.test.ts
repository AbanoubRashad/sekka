import { describe, expect, it } from "vitest";
import { resolveMapTiles } from "./map-tiles";

describe("resolveMapTiles", () => {
  it("falls back to the public OpenStreetMap server", () => {
    const t = resolveMapTiles({});
    expect(t.url).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(t.attribution).toContain("OpenStreetMap");
    expect(t.maxZoom).toBe(19);
  });

  it("uses MapTiler when a key is set and keeps the OSM credit", () => {
    const t = resolveMapTiles({ NEXT_PUBLIC_MAPTILER_KEY: " abc 123 " });
    expect(t.url).toBe("https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=abc%20123");
    expect(t.attribution).toContain("MapTiler");
    expect(t.attribution).toContain("OpenStreetMap");
  });

  it("uses Stadia when only its key is set", () => {
    const t = resolveMapTiles({ NEXT_PUBLIC_STADIA_KEY: "k" });
    expect(t.url).toContain("tiles.stadiamaps.com");
    expect(t.url).toContain("api_key=k");
  });

  it("a custom template wins over provider keys", () => {
    const t = resolveMapTiles({
      NEXT_PUBLIC_MAP_TILES_URL: "https://tiles.example.com/{z}/{x}/{y}.png",
      NEXT_PUBLIC_MAP_TILES_ATTRIBUTION: "Example",
      NEXT_PUBLIC_MAPTILER_KEY: "abc",
    });
    expect(t).toEqual({
      url: "https://tiles.example.com/{z}/{x}/{y}.png",
      attribution: "Example",
      maxZoom: 19,
    });
  });

  it("ignores a custom template that is not https or lacks {z}/{x}/{y}", () => {
    expect(
      resolveMapTiles({ NEXT_PUBLIC_MAP_TILES_URL: "http://tiles.example.com/{z}/{x}/{y}.png" }).url,
    ).toContain("openstreetmap");
    expect(resolveMapTiles({ NEXT_PUBLIC_MAP_TILES_URL: "https://tiles.example.com/map.png" }).url).toContain(
      "openstreetmap",
    );
  });
});
