import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleCuisines, sampleRestaurants } from "./sample-catalog";

const publicFile = (p: string) => path.join(process.cwd(), "public", p);

describe("sample catalog", () => {
  it("has the seeded restaurants and cuisines", () => {
    expect(sampleRestaurants).toHaveLength(20);
    expect(sampleCuisines.length).toBeGreaterThan(5);
  });

  it("only points at photos that exist in public/", () => {
    const images = [
      ...sampleCuisines.map((c) => c.image),
      ...sampleRestaurants.flatMap((r) => [r.cover, ...r.popular.map((d) => d.image)]),
    ];
    const missing = images.filter((img) => !existsSync(publicFile(img)));
    expect(missing).toEqual([]);
  });

  it("every restaurant belongs to a known cuisine", () => {
    const slugs = new Set(sampleCuisines.map((c) => c.slug));
    expect(sampleRestaurants.every((r) => slugs.has(r.cuisine))).toBe(true);
  });
});
