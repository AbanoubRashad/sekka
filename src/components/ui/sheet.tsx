"use client";

import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SheetProps = {
  trigger: ReactNode;
  title: string;
  closeLabel: string;
  children: ReactNode;
  /** bottom on mobile (default), end = side panel */
  side?: "bottom" | "end";
};

export function Sheet({ trigger, title, closeLabel, children, side = "bottom" }: SheetProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-violet/40" />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex flex-col gap-4 bg-card p-6 text-violet shadow-2xl focus:outline-none",
            side === "bottom" && "inset-x-0 bottom-0 max-h-[85vh] rounded-t-card-lg",
            side === "end" && "inset-y-0 end-0 w-full max-w-md rounded-s-card-lg",
          )}
        >
          <div className="flex items-center justify-between gap-4">
            <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
            <Dialog.Close
              aria-label={closeLabel}
              className="flex size-11 items-center justify-center rounded-full bg-paper"
            >
              <X aria-hidden="true" className="size-5" />
            </Dialog.Close>
          </div>
          <Dialog.Description asChild>
            <div>{children}</div>
          </Dialog.Description>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
