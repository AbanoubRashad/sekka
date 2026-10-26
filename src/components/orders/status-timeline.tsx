import { Check } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { ORDER_STEPS, formatTime, type OrderStatus } from "@/lib/orders/format";
import { cn } from "@/lib/utils";

type Props = {
  locale: Locale;
  t: Dictionary["orders"];
  status: OrderStatus;
  events: { to_status: string; created_at: string }[];
};

/** Vertical timeline: done steps in mint with their time, the current step highlighted, the rest muted. */
export function StatusTimeline({ locale, t, status, events }: Props) {
  const reached = new Map(events.map((e) => [e.to_status, e.created_at]));
  const currentIndex = ORDER_STEPS.indexOf(status as (typeof ORDER_STEPS)[number]);
  const labels = t.status as Record<string, string>;

  return (
    <ol className="flex flex-col">
      {ORDER_STEPS.map((step, i) => {
        const done = currentIndex >= i;
        const current = currentIndex === i && status !== "delivered";
        const at = reached.get(step);
        return (
          <li key={step} className="relative flex gap-4 pb-6 last:pb-0">
            {i < ORDER_STEPS.length - 1 ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute start-[15px] top-8 h-[calc(100%-2rem)] w-0.5",
                  currentIndex > i ? "bg-mint" : "border-s-2 border-dashed border-line bg-transparent",
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2",
                done ? "border-mint bg-mint text-violet" : "border-line bg-card text-muted",
                current && "ring-4 ring-mint/40",
              )}
            >
              {done ? (
                <Check aria-hidden="true" className="size-4" />
              ) : (
                <span className="size-2 rounded-full bg-line" />
              )}
            </span>
            <div className="flex flex-1 items-center justify-between gap-3 pt-1">
              <span
                className={cn("font-bold", !done && "text-muted")}
                aria-current={current ? "step" : undefined}
              >
                {labels[step]}
              </span>
              {at ? (
                <time className="text-sm text-muted" dateTime={at}>
                  {formatTime(at, locale)}
                </time>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
