import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { SiteHeader } from "@/components/layout/site-header";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.checkout.title, robots: { index: false } };
}

export default async function CheckoutPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-6 px-4 py-8 md:px-6">
        <h1 className="text-3xl font-extrabold">{dict.checkout.title}</h1>
        <Suspense
          fallback={<div className="h-96 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none" />}
        >
          <CheckoutContent locale={locale} dict={dict} />
        </Suspense>
      </main>
    </>
  );
}

async function CheckoutContent({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Awaited<ReturnType<typeof getDictionary>>;
}) {
  const user = await getSessionUser();
  if (!user) {
    // Sign-in happens here, at checkout; the guest cart stays in the browser and survives it.
    return (
      <section className="mx-auto w-full max-w-md rounded-card-lg border-2 border-line bg-card p-6">
        <h2 className="text-2xl font-extrabold">{dict.checkout.signInTitle}</h2>
        <p className="mt-1 mb-6 text-muted">{dict.auth.subtitle}</p>
        <SignInPanel locale={locale} t={dict.auth} next={`/${locale}/checkout`} compact />
      </section>
    );
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: addresses }, { data: zones }] = await Promise.all([
    supabase
      .from("addresses")
      .select("id, label, building, floor, apartment, landmark, is_default")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("created_at"),
    supabase.from("zones").select("slug, name_ar, name_en").eq("is_active", true).order("name_ar"),
  ]);

  return (
    <CheckoutForm
      locale={locale}
      t={{ checkout: dict.checkout, cart: dict.cart }}
      addresses={(addresses ?? []).map((a) => ({
        id: a.id,
        label: a.label,
        building: a.building,
        floor: a.floor,
        apartment: a.apartment,
        landmark: a.landmark,
        isDefault: a.is_default,
      }))}
      zones={(zones ?? []).map((z) => ({ slug: z.slug, name: locale === "ar" ? z.name_ar : z.name_en }))}
    />
  );
}
