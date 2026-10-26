import { describe, expect, it } from "vitest";
import { parsePoint } from "./order-tracking";

describe("parsePoint", () => {
  it("decodes an EWKB point with SRID (what Realtime sends for geography)", () => {
    // SRID=4326;POINT(30.948 29.972), little-endian
    const hex = "0101000020E6100000A69BC420B0F23E4046B6F3FDD4F83D40";
    const p = parsePoint(hex);
    expect(p?.lng).toBeCloseTo(30.948, 6);
    expect(p?.lat).toBeCloseTo(29.972, 6);
  });

  it("returns null for junk", () => {
    expect(parsePoint(null)).toBeNull();
    expect(parsePoint("abc")).toBeNull();
    expect(parsePoint(42)).toBeNull();
  });
});
