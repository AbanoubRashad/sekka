import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { AppHeader } from "@/components/layout/app-header";
import { CourierApp } from "@/components/courier/courier-app";
import { loadCourier } from "@/lib/courier/data";

// Rendered behind a role guard, so it cannot be prerendered for instant navigation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.courier.title, robots: { index: false } };
}

export default async function CourierPage() {
  const dict = await getDictionary();
  return (
    <>
      <AppHeader title={dict.courier.title} path="/courier" dark />
      <main className="flex-1 bg-courier text-butter">
        <Suspense
          fallback={
            <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-5">
              <div className="h-24 animate-pulse rounded-card bg-white/5 motion-reduce:animate-none" />
              <div className="h-64 animate-pulse rounded-card bg-white/5 motion-reduce:animate-none" />
            </div>
          }
        >
          <Content />
        </Suspense>
      </main>
    </>
  );
}

async function Content() {
  const [dict, locale, data] = await Promise.all([getDictionary(), getLocale(), loadCourier()]);
  if (!data?.courier) {
    return <p className="mx-auto max-w-md p-10 text-center text-lg font-bold">{dict.courier.notCourier}</p>;
  }
  return (
    <CourierApp
      locale={locale}
      t={dict.courier}
      courier={data.courier}
      active={data.active}
      stats={data.stats}
    />
  );
}
