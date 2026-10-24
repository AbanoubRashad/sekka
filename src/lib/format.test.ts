import { describe, expect, it } from "vitest";
import { formatEGP, toArabicDigits } from "./format";

describe("toArabicDigits", () => {
  it("converts western digits", () => {
    expect(toArabicDigits("4827")).toBe("٤٨٢٧");
    expect(toArabicDigits(20)).toBe("٢٠");
  });
});

describe("formatEGP", () => {
  it("formats whole pounds from piasters", () => {
    expect(formatEGP(6500, "en")).toBe("EGP 65");
    expect(formatEGP(6500, "ar")).toBe("٦٥ ج.م");
  });
  it("keeps piasters when present", () => {
    expect(formatEGP(6550, "en")).toBe("EGP 65.5");
  });
});
