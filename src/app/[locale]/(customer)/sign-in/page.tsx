import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { RoadLine } from "@/components/layout/road-line";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.auth.title, robots: { index: false } };
}

export default async function SignInPage({ searchParams }: PageProps<"/[locale]/sign-in">) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <SiteHeader />
      <main className="relative flex flex-1 items-start justify-center overflow-hidden px-4 py-10 md:py-16">
        <RoadLine className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full opacity-15" />
        <div className="relative w-full max-w-md rounded-card-lg border-2 border-line bg-card p-6 md:p-8">
          <h1 className="text-3xl font-extrabold">{dict.auth.title}</h1>
          <p className="mt-1 mb-6 text-muted">{dict.auth.subtitle}</p>
          <Suspense fallback={<SignInPanel locale={locale} t={dict.auth} />}>
            <WithNext searchParams={searchParams} locale={locale} t={dict.auth} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

async function WithNext({
  searchParams,
  locale,
  t,
}: {
  searchParams: PageProps<"/[locale]/sign-in">["searchParams"];
  locale: Awaited<ReturnType<typeof getLocale>>;
  t: Awaited<ReturnType<typeof getDictionary>>["auth"];
}) {
  const { next } = await searchParams;
  return <SignInPanel locale={locale} t={t} next={typeof next === "string" ? next : undefined} />;
}
