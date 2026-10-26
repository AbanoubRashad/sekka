import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { RoadLine } from "@/components/layout/road-line";
import { HomeCatalog } from "@/components/home/home-catalog";
import { AreaSearch } from "@/components/home/area-search";
import { getCuisines, getRestaurants, getZones, toCard } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { fill } from "@/lib/utils";

export default async function HomePage() {
  const [dict, locale, cuisines, all, zones] = await Promise.all([
    getDictionary(),
    getLocale(),
    getCuisines(),
    getRestaurants(),
    getZones(),
  ]);
  const count = (n: number) => fill(dict.seo.restaurantsCount, { n: formatNumber(n, locale) });
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-violet text-butter">
          <RoadLine className="absolute inset-0 size-full" />
          <div className="relative mx-auto flex max-w-[1240px] flex-col gap-6 px-6 pt-20 pb-20">
            <h1 className="text-5xl leading-tight font-extrabold md:text-7xl">
              {dict.home.headlineA} <span className="text-mint">{dict.home.headlineB}</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-on-dark-muted">{dict.home.subtitle}</p>
            <AreaSearch
              locale={locale}
              t={{
                addressLabel: dict.home.addressLabel,
                addressPlaceholder: dict.home.addressPlaceholder,
                useLocation: dict.home.useLocation,
                search: dict.home.search,
                notFound: dict.seo.notFoundArea,
                locating: dict.home.locating,
                locationDenied: dict.home.locationDenied,
              }}
            />
          </div>
        </section>
        <HomeCatalog
          locale={locale}
          cuisines={cuisines.map((c) => ({
            slug: c.slug,
            name: c.name[locale],
            image: c.image,
            href: `/${locale}/cuisine/${c.slug}`,
          }))}
          restaurants={all.map((r) => toCard(r, locale, dict))}
          labels={{
            cuisines: dict.home.cuisinesTitle,
            popular: dict.home.popularTitle,
            all: dict.home.all,
            sample: dict.home.sampleData,
            count: dict.home.count,
            seeAll: dict.home.seeAll,
          }}
        />
        <section id="areas" aria-labelledby="areas-title" className="scroll-mt-4 bg-mint-soft">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-6 py-14">
            <div className="flex flex-col gap-2">
              <h2 id="areas-title" className="text-2xl font-extrabold md:text-3xl">
                {dict.seo.areasTitle}
              </h2>
              <p className="text-muted">{dict.seo.areasSubtitle}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {zones.map((z, i) => (
                <li key={z.slug}>
                  <Link
                    href={`/${locale}/area/${z.slug}`}
                    className={`flex h-full flex-col gap-1 rounded-card border-2 border-violet bg-card p-5 transition-transform hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${i % 2 ? "rotate-1" : "-rotate-1"}`}
                  >
                    <span className="text-xl font-extrabold">{z.name[locale]}</span>
                    <span className="text-sm font-semibold text-muted">
                      {count(all.filter((r) => r.zone.slug === z.slug).length)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <nav aria-label={dict.seo.cuisines} className="flex flex-col gap-3">
              <h3 className="text-lg font-extrabold">{dict.seo.cuisines}</h3>
              <ul className="flex flex-wrap gap-2">
                {cuisines.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/${locale}/cuisine/${c.slug}`}
                      className="inline-flex min-h-11 items-center rounded-full border-2 border-line bg-card px-4 font-bold transition-colors hover:border-violet"
                    >
                      {c.name[locale]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>
      </main>
    </>
  );
}
