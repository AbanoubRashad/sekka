import { describe, expect, it } from "vitest";
import ar from "./messages/ar.json";
import en from "./messages/en.json";

type Tree = { [key: string]: string | Tree } | Tree[] | string[];

/** Every leaf as "a.b.c" (array items as "a.0") with its value. */
function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree) as [string, string | Tree][]) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [p, v] of leaves(value, path)) out.set(p, v);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("messages", () => {
  const arLeaves = leaves(ar as Tree);
  const enLeaves = leaves(en as Tree);

  it("Arabic and English have the same keys", () => {
    const missingInEn = [...arLeaves.keys()].filter((k) => !enLeaves.has(k));
    const missingInAr = [...enLeaves.keys()].filter((k) => !arLeaves.has(k));
    expect({ missingInEn, missingInAr }).toEqual({ missingInEn: [], missingInAr: [] });
  });

  it("no string is empty", () => {
    const empty = [...arLeaves, ...enLeaves].filter(([, v]) => v.trim() === "").map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("placeholders match between languages", () => {
    const mismatched = [...arLeaves]
      .filter(([k, v]) => enLeaves.has(k) && placeholders(v).join() !== placeholders(enLeaves.get(k)!).join())
      .map(([k]) => k);
    expect(mismatched).toEqual([]);
  });
});
