import { describe, expect, it } from "vitest";
import { formatEgyptianPhone, normalizeEgyptianPhone } from "./phone";

describe("normalizeEgyptianPhone", () => {
  it.each([
    ["01001234567", "+201001234567"],
    ["010 0123 4567", "+201001234567"],
    ["+20 100 123 4567", "+201001234567"],
    ["00201112223334", "+201112223334"],
    ["201223334445", "+201223334445"],
    ["٠١٥٥٥٥٥٥٥٥٥", "+201555555555"],
    ["010-0123-4567", "+201001234567"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeEgyptianPhone(input)).toBe(expected);
  });

  it.each(["", "0100123456", "010012345678", "01301234567", "+441632960961", "abc", "0223456789"])(
    "rejects %s",
    (input) => {
      expect(normalizeEgyptianPhone(input)).toBeNull();
    },
  );
});

describe("formatEgyptianPhone", () => {
  it("shows the local form in groups", () => {
    expect(formatEgyptianPhone("+201001234567")).toBe("010 0123 4567");
  });
  it("leaves anything else untouched", () => {
    expect(formatEgyptianPhone("+441632960961")).toBe("+441632960961");
  });
});
