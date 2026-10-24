import { LocateFixed, MapPin } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { RoadLine } from "@/components/layout/road-line";
import { Button } from "@/components/ui/button";
import { HomeCatalog } from "@/components/home/home-catalog";
import { sampleCuisines, sampleRestaurants } from "@/lib/sample-catalog";
import { formatEGP, toArabicDigits } from "@/lib/format";

export default async function HomePage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const num = (n: number | string) => (locale === "ar" ? toArabicDigits(n) : String(n));
  const cuisineName = Object.fromEntries(sampleCuisines.map((c) => [c.slug, c.name[locale]]));
  const restaurants = sampleRestaurants.map((r) => ({
    slug: r.slug,
    cuisine: r.cuisine,
    name: r.name[locale],
    meta: `${cuisineName[r.cuisine]} · ${r.zone[locale]}`,
    href: `/${locale}/r/${r.slug}`,
    cover: r.cover,
    rating: num(r.rating.toFixed(1)).replace(".", locale === "ar" ? "٫" : "."),
    details: dict.home.details
      .replace("{min}", num(r.prepMinutes + 10))
      .replace("{max}", num(r.prepMinutes + 25))
      .replace("{fee}", formatEGP(r.deliveryFee, locale)),
  }));
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-violet text-butter">
          <RoadLine className="absolute inset-0 size-full" />
          <div className="relative mx-auto flex max-w-[1240px] flex-col gap-6 px-6 pt-20 pb-28">
            <h1 className="text-5xl leading-tight font-extrabold md:text-7xl">
              {dict.home.headlineA} <span className="text-mint">{dict.home.headlineB}</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-on-dark-muted">{dict.home.subtitle}</p>
            <form className="flex max-w-2xl flex-wrap gap-2 rounded-card bg-paper p-2" action="#">
              <label className="flex min-h-14 flex-1 basis-72 items-center gap-3 px-3 text-violet">
                <MapPin aria-hidden="true" className="size-5 shrink-0" />
                <span className="sr-only">{dict.home.addressLabel}</span>
                <input
                  name="address"
                  placeholder={dict.home.addressPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
                />
              </label>
              <Button type="button" variant="outline" className="h-14 border-line bg-card">
                <LocateFixed aria-hidden="true" className="size-5" />
                {dict.home.useLocation}
              </Button>
              <Button type="submit" size="lg">
                {dict.home.search}
              </Button>
            </form>
          </div>
        </section>
        <HomeCatalog
          locale={locale}
          cuisines={sampleCuisines.map((c) => ({ slug: c.slug, name: c.name[locale], image: c.image }))}
          restaurants={restaurants}
          labels={{
            cuisines: dict.home.cuisinesTitle,
            popular: dict.home.popularTitle,
            all: dict.home.all,
            sample: dict.home.sampleData,
            count: dict.home.count,
          }}
        />
      </main>
    </>
  );
}
