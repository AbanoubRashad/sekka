import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LetterTile } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type RestaurantCardProps = {
  name: string;
  meta: string;
  coverPath?: string | null;
  badge?: string;
  rating?: string;
  details?: string;
  /** Load the cover right away (for cards above the fold). */
  eager?: boolean;
  /** Makes the whole card a link to the restaurant page. */
  href?: string;
  className?: string;
};

/** Restaurant tile used in listings: cover photo on top, name, cuisine and delivery details below. */
export function RestaurantCard({
  name,
  meta,
  coverPath,
  badge,
  rating,
  details,
  eager = false,
  href,
  className,
}: RestaurantCardProps) {
  return (
    <article
      className={cn(
        "relative flex flex-col overflow-hidden rounded-card border-2 border-line bg-card text-violet",
        "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-violet",
        href && "transition-colors hover:border-mint",
        className,
      )}
    >
      <div className="relative aspect-[16/10] bg-mint-soft">
        {coverPath ? (
          <Image
            src={coverPath}
            alt=""
            fill
            loading={eager ? "eager" : "lazy"}
            sizes="(min-width: 1280px) 290px, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <LetterTile letter={name.charAt(0)} />
          </div>
        )}
        {badge ? (
          <Badge tone="violet" className="absolute start-3 top-3">
            {badge}
          </Badge>
        ) : null}
        {rating ? (
          <span className="absolute end-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-butter px-2.5 py-1 text-sm font-extrabold shadow-sm">
            <Star aria-hidden="true" className="size-4 fill-current" />
            {rating}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="text-lg font-bold">
          {href ? (
            <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        <p className="text-sm text-muted">{meta}</p>
        {details ? <p className="mt-auto pt-2 text-sm font-semibold">{details}</p> : null}
      </div>
    </article>
  );
}
