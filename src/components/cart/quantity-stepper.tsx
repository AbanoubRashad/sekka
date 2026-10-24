"use client";

import { Minus, Plus } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  locale: Locale;
  increaseLabel: string;
  decreaseLabel: string;
  min?: number;
  max?: number;
  size?: "sm" | "md";
  className?: string;
};

/** − n + pill. Going below `min` (default 0) is how a cart line gets removed. */
export function QuantityStepper({
  value,
  onChange,
  locale,
  increaseLabel,
  decreaseLabel,
  min = 0,
  max = 20,
  size = "sm",
  className,
}: QuantityStepperProps) {
  const button = cn(
    "flex items-center justify-center rounded-full text-violet transition-colors hover:bg-violet/10 disabled:opacity-40",
    size === "sm" ? "size-9" : "size-11",
  );
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-full bg-butter p-1", className)}>
      <button
        type="button"
        className={button}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={decreaseLabel}
      >
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <span
        className={cn("min-w-6 text-center font-extrabold", size === "md" && "text-lg")}
        aria-live="polite"
      >
        {formatNumber(value, locale)}
      </span>
      <button
        type="button"
        className={button}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={increaseLabel}
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
