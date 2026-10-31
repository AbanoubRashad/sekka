"use client";

import { startTransition, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveOptionGroups } from "@/lib/partner/actions";
import type { PartnerMenuItem, PartnerOptionGroup } from "@/lib/partner/data";
import { optionGroupsSchema } from "@/lib/partner/option-plan";
import { cn, fill } from "@/lib/utils";
import { EditorDialog } from "./editor-dialog";

type ET = Dictionary["partner"]["editor"];

// Draft rows keep a local key for React; `id` is set only for rows that already exist.
type DraftOption = { key: string; id?: string; nameAr: string; nameEn: string; price: string };
type DraftGroup = {
  key: string;
  id?: string;
  nameAr: string;
  nameEn: string;
  required: boolean;
  /** min_select of an existing required group (kept when it is more than one) */
  minSelect: number;
  maxSelect: number;
  options: DraftOption[];
};

let seq = 0;
const newKey = () => `draft-${++seq}`;
const emptyOption = (): DraftOption => ({ key: newKey(), nameAr: "", nameEn: "", price: "0" });
const emptyGroup = (): DraftGroup => ({
  key: newKey(),
  nameAr: "",
  nameEn: "",
  required: true,
  minSelect: 1,
  maxSelect: 1,
  options: [emptyOption(), emptyOption()],
});

function toDraft(groups: PartnerOptionGroup[]): DraftGroup[] {
  return groups.map((g) => ({
    key: g.id,
    id: g.id,
    nameAr: g.nameAr,
    nameEn: g.nameEn,
    required: g.minSelect > 0,
    minSelect: g.minSelect,
    maxSelect: g.maxSelect,
    options: g.options.map((o) => ({
      key: o.id,
      id: o.id,
      nameAr: o.nameAr,
      nameEn: o.nameEn,
      price: String(o.priceDelta / 100),
    })),
  }));
}

const toPiasters = (v: string) => Math.round(Number(v.replace(",", ".")) * 100);

/** Sizes and extras of one dish: groups with their options, saved together. */
export function OptionGroupsDialog({
  restaurantId,
  item,
  locale,
  e,
  onClose,
  onDone,
}: {
  restaurantId: string;
  item: PartnerMenuItem;
  locale: Locale;
  e: ET;
  onClose: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [groups, setGroups] = useState<DraftGroup[]>(() => toDraft(item.optionGroups));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const itemName = locale === "ar" ? item.nameAr : item.nameEn;

  const updateGroup = (key: string, patch: Partial<DraftGroup>) =>
    setGroups((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  const updateOption = (groupKey: string, key: string, patch: Partial<DraftOption>) =>
    setGroups((gs) =>
      gs.map((g) =>
        g.key === groupKey
          ? { ...g, options: g.options.map((o) => (o.key === key ? { ...o, ...patch } : o)) }
          : g,
      ),
    );

  function submit() {
    const input = groups.map((g) => {
      const maxSelect = Math.min(g.maxSelect, g.options.length);
      return {
        id: g.id,
        nameAr: g.nameAr,
        nameEn: g.nameEn,
        minSelect: g.required ? Math.min(Math.max(g.minSelect, 1), maxSelect) : 0,
        maxSelect,
        options: g.options.map((o) => ({
          id: o.id,
          nameAr: o.nameAr,
          nameEn: o.nameEn,
          priceDelta: toPiasters(o.price),
        })),
      };
    });
    if (!optionGroupsSchema.safeParse(input).success) return setError(e.optionsInvalid);
    setError(null);
    start(async () => {
      const res = await saveOptionGroups({ itemId: item.id, restaurantId, groups: input });
      if (!res.ok) {
        // a write may have failed half way: show what was actually saved
        router.refresh();
        return setError(res.error === "invalid" ? e.optionsInvalid : e.failed);
      }
      // close together with the refreshed menu, so reopening never shows stale data
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  return (
    <EditorDialog title={fill(e.optionsTitle, { name: itemName })} closeLabel={e.cancel} onClose={onClose}>
      <form action={submit} className="flex flex-col gap-4">
        <p className="-mt-2 text-sm text-muted">{e.optionsHint}</p>

        {groups.map((g) => {
          const label = (locale === "ar" ? g.nameAr : g.nameEn) || e.untitledGroup;
          return (
            <fieldset key={g.key} className="flex flex-col gap-3 rounded-card border-2 border-line p-4">
              <legend className="px-1 font-extrabold">{label}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label={e.groupNameAr}
                  value={g.nameAr}
                  onChange={(ev) => updateGroup(g.key, { nameAr: ev.target.value })}
                  required
                  maxLength={60}
                  dir="rtl"
                  lang="ar"
                />
                <Input
                  label={e.groupNameEn}
                  value={g.nameEn}
                  onChange={(ev) => updateGroup(g.key, { nameEn: ev.target.value })}
                  required
                  maxLength={60}
                  dir="ltr"
                  lang="en"
                />
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={g.required}
                    onChange={(ev) => updateGroup(g.key, { required: ev.target.checked })}
                    className="size-5 accent-[var(--violet)]"
                  />
                  {e.required}
                </label>
                <div className="w-40">
                  <Input
                    label={e.maxPicks}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={g.options.length}
                    value={String(g.maxSelect)}
                    onChange={(ev) =>
                      updateGroup(g.key, { maxSelect: Math.max(1, Number(ev.target.value) || 1) })
                    }
                    dir="ltr"
                  />
                </div>
              </div>

              <ul className="flex flex-col gap-3">
                {g.options.map((o) => {
                  const optionLabel = (locale === "ar" ? o.nameAr : o.nameEn) || e.untitledGroup;
                  return (
                    <li
                      key={o.key}
                      className="grid items-end gap-2 rounded-button bg-paper p-3 sm:grid-cols-[1fr_1fr_8rem_auto]"
                    >
                      <Input
                        label={e.optionNameAr}
                        value={o.nameAr}
                        onChange={(ev) => updateOption(g.key, o.key, { nameAr: ev.target.value })}
                        required
                        maxLength={60}
                        dir="rtl"
                        lang="ar"
                      />
                      <Input
                        label={e.optionNameEn}
                        value={o.nameEn}
                        onChange={(ev) => updateOption(g.key, o.key, { nameEn: ev.target.value })}
                        required
                        maxLength={60}
                        dir="ltr"
                        lang="en"
                      />
                      <Input
                        label={e.extraPrice}
                        value={o.price}
                        onChange={(ev) => updateOption(g.key, o.key, { price: ev.target.value })}
                        inputMode="decimal"
                        pattern="[0-9]+([.,][0-9]{1,2})?"
                        required
                        dir="ltr"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={g.options.length === 1}
                        aria-label={fill(e.removeOption, { name: optionLabel })}
                        onClick={() =>
                          updateGroup(g.key, { options: g.options.filter((x) => x.key !== o.key) })
                        }
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={g.options.length >= 15}
                  onClick={() => updateGroup(g.key, { options: [...g.options, emptyOption()] })}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  {e.addOption}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ms-auto"
                  onClick={() => setGroups((gs) => gs.filter((x) => x.key !== g.key))}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  {fill(e.removeGroup, { name: label })}
                </Button>
              </div>
            </fieldset>
          );
        })}

        {groups.length === 0 ? (
          <p className="rounded-button border-2 border-dashed border-line p-5 text-center text-sm text-muted">
            {e.noOptions}
          </p>
        ) : null}

        <Button
          type="button"
          variant="outline"
          disabled={groups.length >= 8}
          onClick={() => setGroups((gs) => [...gs, emptyGroup()])}
          className="self-start"
        >
          <Plus aria-hidden="true" className="size-4" />
          {e.addGroup}
        </Button>

        <p
          role="alert"
          className={cn(
            "rounded-button bg-pink-soft p-3 text-sm font-semibold text-pink-ink",
            !error && "hidden",
          )}
        >
          {error}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? e.saving : e.save}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            {e.cancel}
          </Button>
        </div>
      </form>
    </EditorDialog>
  );
}
