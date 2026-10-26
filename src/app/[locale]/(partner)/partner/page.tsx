import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { AppHeader } from "@/components/layout/app-header";
import { PartnerDashboard } from "@/components/partner/partner-dashboard";
import { loadPartnerDashboard } from "@/lib/partner/data";

// Rendered behind a role guard, so it cannot be prerendered for instant navigation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.partner.title, robots: { index: false } };
}

export default async function PartnerPage({ searchParams }: PageProps<"/[locale]/partner">) {
  const dict = await getDictionary();
  return (
    <>
      <AppHeader title={dict.partner.title} path="/partner" />
      <main className="flex-1 bg-paper">
        <Suspense
          fallback={
            <div className="mx-auto grid max-w-[1400px] gap-4 px-6 py-6 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none"
                />
              ))}
            </div>
          }
        >
          <Content searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/partner">["searchParams"] }) {
  const [{ r }, dict, locale] = await Promise.all([searchParams, getDictionary(), getLocale()]);
  const data = await loadPartnerDashboard(typeof r === "string" ? r : undefined);
  if (!data?.restaurant) {
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="text-lg font-bold">{dict.partner.noRestaurant}</p>
        <Link href={`/${locale}`} className="mt-3 inline-block font-bold underline underline-offset-4">
          {dict.sections.backHome}
        </Link>
      </div>
    );
  }
  return (
    <PartnerDashboard
      locale={locale}
      t={dict.partner}
      restaurants={[...data.restaurants]}
      restaurant={data.restaurant}
      orders={[...data.orders]}
      menu={[...data.menu]}
      stats={data.stats}
    />
  );
}
