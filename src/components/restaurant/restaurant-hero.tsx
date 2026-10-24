import Image from "next/image";
import { Clock, Star } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Badge } from "@/components/ui/badge";
import { formatEGP, formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";

type RestaurantHeroProps = {
  locale: Locale;
  t: Dictionary["restaurant"];
  name: string;
  meta: string;
  cover: string;
  openUntil: string;
  rating: number;
  ratingCount: number;
  window: [number, number];
  deliveryFee: number;
  minOrder: number;
};

/** Cover band with an overlapping info card: name, cuisines, hours and the four key numbers. */
export function RestaurantHero(props: RestaurantHeroProps) {
  const { locale, t } = props;
  const stats = [
    {
      value: (
        <span className="inline-flex items-center gap-1">
          <Star aria-hidden="true" className="size-4 fill-current" />
          {formatNumber(props.rating, locale, { minimumFractionDigits: 1 })}
        </span>
      ),
      label: fill(t.ratings, { n: formatNumber(props.ratingCount, locale) }),
    },
    {
      value: fill(t.minutes, {
        min: formatNumber(props.window[0], locale),
        max: formatNumber(props.window[1], locale),
      }),
      label: t.deliveryTime,
    },
    { value: formatEGP(props.deliveryFee, locale), label: t.deliveryFee },
    { value: formatEGP(props.minOrder, locale), label: t.minOrder },
  ];

  return (
    <section className="mx-auto max-w-[1320px] px-4 pt-4 md:px-6 md:pt-6">
      <div className="relative h-44 overflow-hidden rounded-card-lg bg-mint md:h-60">
        <Image
          src={props.cover}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1320px) 1272px, 100vw"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-violet/60 via-violet/10 to-transparent"
        />
      </div>
      <div className="relative z-10 mx-3 -mt-14 flex flex-col gap-5 rounded-card-lg border-2 border-line bg-card p-5 md:mx-6 md:-mt-20 md:flex-row md:items-end md:justify-between md:p-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl leading-tight font-extrabold md:text-4xl">{props.name}</h1>
            <Badge tone="success" className="gap-1.5">
              <Clock aria-hidden="true" className="size-3.5" />
              {props.openUntil}
            </Badge>
          </div>
          <p className="text-muted">{props.meta}</p>
        </div>
        <dl className="grid grid-cols-4 gap-2 border-t-2 border-line pt-4 text-center md:flex md:gap-8 md:border-0 md:pt-0">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse gap-1">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="font-extrabold whitespace-nowrap md:text-lg">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
