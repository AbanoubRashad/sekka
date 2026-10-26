"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { rateOrderAction } from "@/lib/orders/actions";
import { formatNumber } from "@/lib/format";
import { cn, fill } from "@/lib/utils";

type RateT = Dictionary["orders"]["rate"];

type RateOrderProps = {
  orderId: string;
  locale: Locale;
  t: RateT;
  restaurantName: string;
  /** Null when no courier delivered the order: only the food is rated. */
  courierName: string | null;
};

/** Star rating for a delivered order: food, courier and an optional comment. */
export function RateOrder({ orderId, locale, t, restaurantName, courierName }: RateOrderProps) {
  const router = useRouter();
  const [food, setFood] = useState(0);
  const [courier, setCourier] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<"already" | "failed" | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!food) return;
    setError(null);
    startTransition(async () => {
      const result = await rateOrderAction({
        orderId,
        restaurantStars: food,
        courierStars: courier || undefined,
        comment,
      });
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="rate-title"
      className="relative overflow-hidden rounded-card border-2 border-dashed border-violet bg-card p-5"
    >
      <span
        aria-hidden="true"
        className="absolute -end-3 -top-3 size-16 rotate-12 rounded-full bg-butter/70"
      />
      <h2 id="rate-title" className="relative mb-4 text-xl font-extrabold">
        {t.title}
      </h2>
      <div className="relative flex flex-col gap-4">
        <StarPicker
          name="food"
          label={fill(t.restaurant, { name: restaurantName })}
          value={food}
          onChange={setFood}
          locale={locale}
          t={t}
        />
        {courierName !== null ? (
          <StarPicker
            name="courier"
            label={courierName ? fill(t.courier, { name: courierName }) : t.courierFallback}
            value={courier}
            onChange={setCourier}
            locale={locale}
            t={t}
          />
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="rate-comment" className="text-sm font-semibold">
            {t.comment}
          </label>
          <textarea
            id="rate-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={t.commentPlaceholder}
            className="rounded-button border-2 border-line bg-card p-3 text-base focus:border-violet focus:outline-none"
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-button bg-pink-soft p-3 text-sm font-semibold text-pink-ink">
            {t[error]}
          </p>
        ) : null}
        <Button onClick={submit} disabled={!food || pending} className="self-start">
          {pending ? t.sending : t.submit}
        </Button>
      </div>
    </section>
  );
}

function StarPicker({
  name,
  label,
  value,
  onChange,
  locale,
  t,
}: {
  name: string;
  label: string;
  value: number;
  onChange: (n: number) => void;
  locale: Locale;
  t: RateT;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            onMouseEnter={() => setHover(n)}
            className="relative flex size-11 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-violet"
          >
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="sr-only"
            />
            <span className="sr-only">{fill(t.star, { n: formatNumber(n, locale) })}</span>
            <Star
              aria-hidden="true"
              className={cn(
                "size-8 transition-transform motion-reduce:transition-none",
                n <= shown ? "scale-110 fill-butter text-violet" : "text-line",
              )}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Read-only stars once the order is rated. */
export function RatedStars({
  stars,
  label,
  locale,
  t,
}: {
  stars: number;
  label: string;
  locale: Locale;
  t: RateT;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted">{label}</span>
      <span className="flex gap-0.5" role="img" aria-label={fill(t.star, { n: formatNumber(stars, locale) })}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            aria-hidden="true"
            className={cn("size-5", n <= stars ? "fill-butter text-violet" : "text-line")}
          />
        ))}
      </span>
    </div>
  );
}
