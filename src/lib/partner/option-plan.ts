import { z } from "zod";

const name = z.string().trim().min(1).max(60);

export const optionSchema = z.object({
  id: z.uuid().optional(),
  nameAr: name,
  nameEn: name,
  /** piasters, on top of the item price */
  priceDelta: z.number().int().min(0).max(50_000),
});

export const optionGroupSchema = z
  .object({
    id: z.uuid().optional(),
    nameAr: name,
    nameEn: name,
    minSelect: z.number().int().min(0).max(15),
    maxSelect: z.number().int().min(1).max(15),
    options: z.array(optionSchema).min(1).max(15),
  })
  .refine((g) => g.minSelect <= g.maxSelect && g.maxSelect <= g.options.length, {
    message: "picks must fit the options",
  });

export const optionGroupsSchema = z.array(optionGroupSchema).max(8);
export type OptionGroupInput = z.infer<typeof optionGroupSchema>;

/** What the item has today: group ids, each with its option ids. */
export type ExistingGroups = Map<string, Set<string>>;

export type OptionPlan = {
  groups: { id: string | null; input: OptionGroupInput; options: { id: string | null; index: number }[] }[];
  /** groups to delete (their options go with them) */
  removeGroups: string[];
  /** options to delete from groups that stay */
  removeOptions: string[];
};

/**
 * Turns the editor's groups into writes. Ids are kept only when they already belong to this item
 * (or that group), so customers' carts holding those options stay valid and nobody can move
 * someone else's rows by sending their ids.
 */
export function planOptionChanges(existing: ExistingGroups, groups: OptionGroupInput[]): OptionPlan {
  const keptGroups = new Set<string>();
  const removeOptions: string[] = [];

  const planned = groups.map((g) => {
    const known = g.id ? existing.get(g.id) : undefined;
    const groupId = known && g.id && !keptGroups.has(g.id) ? g.id : null;
    if (groupId) keptGroups.add(groupId);

    const keptOptions = new Set<string>();
    const options = g.options.map((o, index) => {
      const keep = groupId && o.id && known?.has(o.id) && !keptOptions.has(o.id) ? o.id : null;
      if (keep) keptOptions.add(keep);
      return { id: keep, index };
    });
    if (groupId && known) for (const id of known) if (!keptOptions.has(id)) removeOptions.push(id);
    return { id: groupId, input: g, options };
  });

  const removeGroups = [...existing.keys()].filter((id) => !keptGroups.has(id));
  return { groups: planned, removeGroups, removeOptions };
}
