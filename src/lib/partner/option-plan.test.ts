import { describe, expect, it } from "vitest";
import { optionGroupsSchema, planOptionChanges, type OptionGroupInput } from "./option-plan";

const G1 = "00000000-0000-4000-8000-000000000001";
const G2 = "00000000-0000-4000-8000-000000000002";
const O1 = "00000000-0000-4000-8000-0000000000a1";
const O2 = "00000000-0000-4000-8000-0000000000a2";
const O3 = "00000000-0000-4000-8000-0000000000a3";
const FOREIGN = "00000000-0000-4000-8000-0000000000ff";

const option = (id?: string) => ({ id, nameAr: "كبير", nameEn: "Large", priceDelta: 500 });
const group = (id: string | undefined, options = [option()]): OptionGroupInput => ({
  id,
  nameAr: "الحجم",
  nameEn: "Size",
  minSelect: 1,
  maxSelect: 1,
  options,
});

describe("planOptionChanges", () => {
  const existing = new Map([
    [G1, new Set([O1, O2])],
    [G2, new Set([O3])],
  ]);

  it("keeps known ids, adds new rows and removes what is gone", () => {
    const plan = planOptionChanges(existing, [group(G1, [option(O1), option()])]);
    expect(plan.groups).toHaveLength(1);
    expect(plan.groups[0].id).toBe(G1);
    expect(plan.groups[0].options.map((o) => o.id)).toEqual([O1, null]);
    expect(plan.removeOptions).toEqual([O2]);
    expect(plan.removeGroups).toEqual([G2]);
  });

  it("never reuses ids that don't belong here", () => {
    const plan = planOptionChanges(existing, [group(FOREIGN, [option(O1)]), group(G2, [option(O1)])]);
    expect(plan.groups[0].id).toBeNull(); // unknown group → new row
    expect(plan.groups[0].options[0].id).toBeNull(); // so its options are new too
    expect(plan.groups[1].id).toBe(G2);
    expect(plan.groups[1].options[0].id).toBeNull(); // O1 belongs to G1, not G2
    expect(plan.removeOptions).toEqual([O3]);
    expect(plan.removeGroups).toEqual([G1]);
  });

  it("treats a repeated id as new the second time", () => {
    const plan = planOptionChanges(existing, [group(G1, [option(O1), option(O1)]), group(G1)]);
    expect(plan.groups.map((g) => g.id)).toEqual([G1, null]);
    expect(plan.groups[0].options.map((o) => o.id)).toEqual([O1, null]);
  });

  it("an empty list removes every group", () => {
    expect(planOptionChanges(existing, []).removeGroups).toEqual([G1, G2]);
  });
});

describe("optionGroupsSchema", () => {
  it("accepts a normal size group", () => {
    expect(optionGroupsSchema.safeParse([group(undefined, [option(), option()])]).success).toBe(true);
  });

  it("rejects picks that don't fit, blank names and huge extras", () => {
    expect(optionGroupsSchema.safeParse([{ ...group(undefined), minSelect: 2, maxSelect: 1 }]).success).toBe(
      false,
    );
    expect(optionGroupsSchema.safeParse([{ ...group(undefined), maxSelect: 2 }]).success).toBe(false);
    expect(optionGroupsSchema.safeParse([group(undefined, [{ ...option(), nameAr: "  " }])]).success).toBe(
      false,
    );
    expect(
      optionGroupsSchema.safeParse([group(undefined, [{ ...option(), priceDelta: 60_000 }])]).success,
    ).toBe(false);
    expect(optionGroupsSchema.safeParse([group(undefined, [])]).success).toBe(false);
  });
});
