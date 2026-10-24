import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { CartPanel } from "@/components/cart/cart-panel";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.checkout.title, robots: { index: false } };
}

/** Checkout shell. Sign-in and `place_order` (cash on delivery) arrive with the database step. */
export default async function CheckoutPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-10">
        <h1 className="text-3xl font-extrabold">{dict.checkout.title}</h1>
        <p className="rounded-card bg-butter p-4 font-semibold">{dict.checkout.soon}</p>
        <div className="rounded-card border-2 border-line bg-card p-5">
          <h2 className="mb-3 text-xl font-extrabold">{dict.cart.title}</h2>
          <CartPanel locale={locale} t={dict.cart} showContinue={false} />
        </div>
      </main>
    </>
  );
}
