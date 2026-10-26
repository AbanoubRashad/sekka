import { describe, expect, it } from "vitest";
import { mapOrderError } from "./errors";

describe("mapOrderError", () => {
  it("maps place_order SQLSTATEs to UI errors", () => {
    expect(mapOrderError("22023", "this address is outside the restaurant's delivery area")).toBe(
      "outside_zone",
    );
    expect(mapOrderError("P0001", "below the minimum order")).toBe("below_min");
    expect(mapOrderError("P0001", "restaurant is not taking orders right now")).toBe("closed");
    expect(mapOrderError("22023", "item x is not available")).toBe("unavailable");
    expect(mapOrderError("0A000", "only cash")).toBe("payment");
    expect(mapOrderError("42501", "permission denied")).toBe("auth");
    expect(mapOrderError(undefined, "network")).toBe("failed");
  });

  it("maps apply_promo errors", () => {
    expect(mapOrderError("22023", "promo code not found")).toBe("promo_invalid");
    expect(mapOrderError("22023", "promo code expired")).toBe("promo_expired");
    expect(mapOrderError("22023", "promo code used up")).toBe("promo_used");
    expect(mapOrderError("22023", "promo code needs a bigger order")).toBe("promo_min");
  });
});
