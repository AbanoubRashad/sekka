import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { cn } from "@/lib/utils";

/** Temporary body for sections that are built in later phases. */
export async function SectionPlaceholder({ title, dark = false }: { title: string; dark?: boolean }) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <main
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center",
        dark && "bg-courier text-butter",
      )}
    >
      <h1 className="text-4xl font-extrabold">{title}</h1>
      <p className={cn("max-w-md text-lg", dark ? "text-on-dark-muted" : "text-muted")}>
        {dict.sections.placeholder}
      </p>
      <Link href={`/${locale}`} className="font-bold underline underline-offset-4">
        {dict.sections.backHome}
      </Link>
    </main>
  );
}
