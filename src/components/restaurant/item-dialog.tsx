"use client";

import { useState, type RefObject } from "react";
import Image from "next/image";
import { Dialog } from "radix-ui";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { isSelectionValid, lineKey, MAX_QUANTITY, type CartLine } from "@/lib/cart/cart-logic";
import { formatEGP } from "@/lib/format";
import { cn, fill } from "@/lib/utils";
import type { MenuContext, MenuItem } from "./types";

type ItemDialogProps = MenuContext & {
  item: MenuItem | null;
  onOpenChange: (open: boolean) => void;
  onAdd: (line: CartLine) => void;
  /** The card or button that opened the dialog; it is unmounted on close, so focus is handed back explicitly. */
  returnFocusTo?: RefObject<HTMLElement | null>;
};

/** Item details: options (min/max enforced), quantity and notes. Bottom sheet on mobile, centered modal on desktop. */
export function ItemDialog({ item, onOpenChange, onAdd, returnFocusTo, locale, t }: ItemDialogProps) {
  return (
    <Dialog.Root open={item !== null} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/50" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            if (!returnFocusTo?.current) return;
            e.preventDefault();
            returnFocusTo.current.focus();
          }}
          className={cn(
            "fixed z-50 flex max-h-[92vh] flex-col overflow-hidden bg-card text-violet shadow-2xl focus:outline-none",
            "inset-x-0 bottom-0 rounded-t-card-lg",
            "md:inset-0 md:m-auto md:h-fit md:max-h-[88vh] md:w-full md:max-w-lg md:rounded-card-lg",
          )}
        >
          {item ? (
            // Re-mount the form for each item so selections start fresh.
            <ItemForm key={item.id} item={item} onAdd={onAdd} locale={locale} t={t} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function defaultSelection(item: MenuItem): Record<string, string[]> {
  // Required single-choice groups start on their first option (usually the base size).
  return Object.fromEntries(
    item.optionGroups.map((g) => [g.id, g.min >= 1 && g.max === 1 ? [g.options[0].id] : []]),
  );
}

function ItemForm({
  item,
  onAdd,
  locale,
  t,
}: MenuContext & { item: MenuItem; onAdd: (line: CartLine) => void }) {
  const [selected, setSelected] = useState(() => defaultSelection(item));
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const tr = t.restaurant;

  const chosen = item.optionGroups.flatMap((g) => g.options.filter((o) => selected[g.id]?.includes(o.id)));
  const unitPrice = item.price + chosen.reduce((sum, o) => sum + o.priceDelta, 0);
  const valid = isSelectionValid(item.optionGroups, selected);

  function toggle(groupId: string, optionId: string, single: boolean, max: number) {
    setSelected((prev) => {
      const current = prev[groupId] ?? [];
      if (single) return { ...prev, [groupId]: [optionId] };
      if (current.includes(optionId)) return { ...prev, [groupId]: current.filter((id) => id !== optionId) };
      if (current.length >= max) return prev;
      return { ...prev, [groupId]: [...current, optionId] };
    });
  }

  function submit() {
    if (!valid) return;
    const optionIds = chosen.map((o) => o.id);
    onAdd({
      key: lineKey(item.id, optionIds, notes),
      itemId: item.id,
      name: item.name,
      image: item.image,
      unitPrice,
      options: chosen.map((o) => ({ id: o.id, name: o.name })),
      notes: notes.trim(),
      quantity,
    });
  }

  return (
    <>
      <div className="relative aspect-[16/9] shrink-0 bg-mint-soft">
        <Image
          src={item.image}
          alt=""
          fill
          sizes="(min-width: 768px) 512px, 100vw"
          className="object-cover"
        />
        <Dialog.Close
          aria-label={tr.close}
          className="absolute end-3 top-3 flex size-11 items-center justify-center rounded-full bg-card/95 shadow"
        >
          <X aria-hidden="true" className="size-5" />
        </Dialog.Close>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-2xl leading-tight font-extrabold">{item.name[locale]}</Dialog.Title>
            {item.popular ? (
              <Badge tone="pink" sticker tilt="right" className="mt-1">
                {tr.popular}
              </Badge>
            ) : null}
          </div>
          <Dialog.Description className="text-muted">{item.description[locale]}</Dialog.Description>
          <p className="text-lg font-extrabold">{formatEGP(item.price, locale)}</p>
        </div>

        {item.optionGroups.map((group) => {
          const single = group.max === 1;
          const hint = single ? tr.chooseOne : fill(tr.chooseUpTo, { n: group.max });
          return (
            <fieldset key={group.id} className="flex flex-col gap-2">
              <legend className="mb-2 flex w-full items-center justify-between gap-2">
                <span className="text-lg font-bold">{group.name[locale]}</span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  {hint}
                  <Badge tone={group.min > 0 ? "violet" : "butter"}>
                    {group.min > 0 ? tr.required : tr.optional}
                  </Badge>
                </span>
              </legend>
              {group.options.map((option) => {
                const checked = selected[group.id]?.includes(option.id) ?? false;
                const full = !single && !checked && (selected[group.id]?.length ?? 0) >= group.max;
                return (
                  <label
                    key={option.id}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-3 rounded-button border-2 px-3 transition-colors",
                      checked ? "border-violet bg-mint-soft" : "border-line hover:border-mint",
                      full && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <input
                      type={single ? "radio" : "checkbox"}
                      name={group.id}
                      checked={checked}
                      disabled={full}
                      onChange={() => toggle(group.id, option.id, single, group.max)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center border-2 border-violet peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet",
                        single ? "rounded-full" : "rounded-md",
                        checked && "bg-violet text-mint",
                      )}
                    >
                      {checked ? <Check className="size-4" /> : null}
                    </span>
                    <span className="flex-1 font-semibold">{option.name[locale]}</span>
                    {option.priceDelta ? (
                      <span dir="ltr" className="text-sm text-muted">
                        +{formatEGP(option.priceDelta, locale)}
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </fieldset>
          );
        })}

        <label className="flex flex-col gap-2">
          <span className="font-bold">{tr.notes}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 140))}
            placeholder={tr.notesPlaceholder}
            rows={2}
            className="resize-none rounded-button border-2 border-line bg-paper px-3 py-2 outline-none focus:border-violet"
          />
        </label>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t-2 border-line p-4">
        <QuantityStepper
          value={quantity}
          onChange={setQuantity}
          min={1}
          max={MAX_QUANTITY}
          size="md"
          locale={locale}
          increaseLabel={fill(t.cart.increase, { name: item.name[locale] })}
          decreaseLabel={fill(t.cart.decrease, { name: item.name[locale] })}
        />
        <Button size="lg" className="flex-1 justify-between" disabled={!valid} onClick={submit}>
          <span>{tr.addToCart}</span>
          <span>{formatEGP(unitPrice * quantity, locale)}</span>
        </Button>
      </div>
    </>
  );
}
