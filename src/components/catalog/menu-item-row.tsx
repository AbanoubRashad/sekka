import Image from "next/image";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MenuItemRowProps = {
  name: string;
  description?: string | null;
  price: string;
  imagePath?: string | null;
  addLabel: string;
  className?: string;
};

/** One dish in a restaurant menu: text on the start side, photo with an add button on the end side. */
export function MenuItemRow({ name, description, price, imagePath, addLabel, className }: MenuItemRowProps) {
  return (
    <article
      className={cn(
        "flex items-center gap-4 rounded-card border-2 border-line bg-card p-3 text-violet",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="font-bold">{name}</h3>
        {description ? <p className="line-clamp-2 text-sm text-muted">{description}</p> : null}
        <p className="font-extrabold">{price}</p>
      </div>
      <div className="relative size-24 shrink-0">
        {imagePath ? (
          <Image src={imagePath} alt="" fill sizes="96px" className="rounded-button object-cover" />
        ) : (
          <div className="size-full rounded-button bg-mint-soft" />
        )}
        <Button
          size="icon"
          aria-label={`${addLabel}: ${name}`}
          className="absolute -bottom-2 end-[-0.5rem] size-11 shadow-md"
        >
          <Plus aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </article>
  );
}
