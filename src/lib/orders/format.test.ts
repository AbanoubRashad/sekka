import { describe, expect, it } from "vitest";
import { lineName } from "./format";

describe("lineName", () => {
  const line = {
    name_snapshot: "Koshary with Liver",
    names_snapshot: { ar: "كشري بالكبدة", en: "Koshary with Liver" },
  };

  it("picks the reader's language", () => {
    expect(lineName(line, "ar")).toBe("كشري بالكبدة");
    expect(lineName(line, "en")).toBe("Koshary with Liver");
  });

  it("falls back to the name the customer saw", () => {
    expect(lineName({ name_snapshot: "رز بلبن", names_snapshot: null }, "en")).toBe("رز بلبن");
    expect(lineName({ name_snapshot: "رز بلبن" }, "en")).toBe("رز بلبن");
    expect(lineName({ name_snapshot: "رز بلبن", names_snapshot: { ar: "رز بلبن", en: " " } }, "en")).toBe(
      "رز بلبن",
    );
    expect(lineName({ name_snapshot: "رز بلبن", names_snapshot: ["x"] }, "en")).toBe("رز بلبن");
  });
});
