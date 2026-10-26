import { describe, expect, it } from "vitest";
import { matchZone, zoneAt, zoneCenter, zones } from "./zones";

describe("matchZone", () => {
  it.each([
    ["اكتوبر", "october"],
    ["٦ أكتوبر", "october"],
    ["6th of October", "october"],
    ["زايد", "sheikh-zayed"],
    ["Sheikh Zayed", "sheikh-zayed"],
    ["الدقي", "dokki"],
    ["mohandessin", "mohandessin"],
    ["امبابة", "imbaba"],
  ])("finds %s", (query, slug) => {
    expect(matchZone(query)?.slug).toBe(slug);
  });

  it("returns null for areas we don't serve", () => {
    expect(matchZone("الإسكندرية")).toBeNull();
    expect(matchZone("   ")).toBeNull();
  });
});

describe("zoneAt", () => {
  it("finds the zone for its own center", () => {
    for (const z of zones) {
      const { lat, lng } = zoneCenter(z);
      expect(zoneAt(lat, lng)?.slug).toBe(z.slug);
    }
  });
  it("returns null outside every zone", () => {
    expect(zoneAt(31.2, 29.9)).toBeNull(); // Alexandria
  });
});
