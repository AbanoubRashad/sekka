"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, ChefHat, Pause, Play, Sparkles } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { advanceDemo, type DemoStep } from "@/lib/demo/actions";
import { cn } from "@/lib/utils";

type T = Dictionary["demo"];

/**
 * Floating panel on the order page during the automatic demo. Every few
 * seconds it asks the server to play the next move of the restaurant or the
 * courier; the page itself updates through Realtime like a real order.
 */
export function DemoDriver({ orderId, locale, t }: { orderId: string; locale: Locale; t: T }) {
  const router = useRouter();
  const [running, setRunning] = useState(true);
  const [last, setLast] = useState<DemoStep | null>(null);
  const courier = useRef<DemoStep["courier"]>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!running || last?.done) return;
    const driving = last?.status === "picked_up";
    const id = setTimeout(
      async () => {
        if (busy.current) return;
        busy.current = true;
        try {
          const step = await advanceDemo({ orderId, courier: courier.current });
          courier.current = step.courier;
          setLast(step);
          // Realtime refreshes the page too; this covers a slow socket.
          if (step.status !== "picked_up") router.refresh();
        } finally {
          busy.current = false;
        }
      },
      last === null ? 1500 : driving ? 1600 : 3500,
    );
    return () => clearTimeout(id);
  }, [running, last, orderId, router]);

  const status = last?.status ?? "placed";
  const message = last?.done ? t.done : ((t.steps as Record<string, string>)[status] ?? t.steps.placed);
  const Icon = last?.actor === "courier" ? Bike : ChefHat;

  return (
    <aside
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl items-center gap-3 rounded-card bg-violet p-3 text-butter shadow-2xl md:bottom-6"
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          last?.done ? "bg-mint text-violet" : "bg-white/10 text-mint",
        )}
      >
        {last?.done ? (
          <Sparkles aria-hidden="true" className="size-5" />
        ) : (
          <Icon aria-hidden="true" className="size-5" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-bold text-mint">{t.badge}</span>
        <span className="truncate font-bold">{message}</span>
      </span>
      {last?.done ? (
        <Link
          href={`/${locale}/demo`}
          className="rounded-button bg-mint px-3 py-2 text-sm font-bold text-violet"
        >
          {t.again}
        </Link>
      ) : (
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          aria-label={running ? t.pause : t.resume}
          className="flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          {running ? (
            <Pause aria-hidden="true" className="size-5" />
          ) : (
            <Play aria-hidden="true" className="size-5" />
          )}
        </button>
      )}
    </aside>
  );
}
