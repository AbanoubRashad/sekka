import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap",
  {
    variants: {
      tone: {
        mint: "bg-mint text-violet",
        pink: "bg-pink text-violet",
        butter: "bg-butter text-violet",
        violet: "bg-violet text-mint",
        success: "bg-mint-soft text-mint-ink",
        alert: "bg-pink-soft text-pink-ink",
      },
      /** Sticker = the brand's slightly rotated pill. Use sparingly. */
      sticker: { true: "", false: "" },
      tilt: { left: "", right: "" },
    },
    compoundVariants: [
      { sticker: true, tilt: "left", className: "-rotate-2" },
      { sticker: true, tilt: "right", className: "rotate-2" },
    ],
    defaultVariants: { tone: "mint", sticker: false, tilt: "left" },
  },
);

type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

export function Badge({ className, tone, sticker, tilt, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, sticker, tilt }), className)} {...props} />;
}
