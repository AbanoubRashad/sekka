import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("rounded-card border-2 border-line bg-card p-4 text-violet", className)} {...props} />
  );
}

/** Colored tile with a letter, used as the image fallback for restaurants and items. */
export function LetterTile({ letter, className }: { letter: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex size-18 shrink-0 items-center justify-center rounded-button bg-mint text-3xl font-extrabold text-violet",
        className,
      )}
    >
      {letter}
    </div>
  );
}
