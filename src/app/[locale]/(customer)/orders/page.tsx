import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { SiteHeader } from "@/components/layout/site-header";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatEGP, formatNumber } from "@/lib/format";
import { formatDate } from "@/lib/orders/format";
import { fill } from "@/lib/utils";

type Dict = Awaited<ReturnType<typeof getDictionary>>;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.orders.title, robots: { index: false } };
}

export default async function OrdersPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-6">
        <h1 className="text-3xl font-extrabold">{dict.orders.title}</h1>
        <Suspense
          fallback={<div className="h-80 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none" />}
        >
          <OrdersList locale={locale} dict={dict} />
        </Suspense>
      </main>
    </>
  );
}

async function OrdersList({ locale, dict }: { locale: Locale; dict: Dict }) {
  const t = dict.orders;
  const user = await getSessionUser();
  if (!user) {
    return (
      <section className="mx-auto w-full max-w-md rounded-card-lg border-2 border-line bg-card p-6">
        <h2 className="mb-6 text-xl font-extrabold">{t.signInFirst}</h2>
        <SignInPanel locale={locale} t={dict.auth} next={`/${locale}/orders`} compact />
      </section>
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, number, status, total, placed_at, restaurants(name_ar, name_en, cover_path), order_items(quantity)",
    )
    .eq("customer_id", user.id)
    .order("placed_at", { ascending: false })
    .limit(50);

  if (!orders?.length) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border-2 border-line bg-card p-10 text-center">
        <p className="text-lg font-bold">{t.empty}</p>
        <Button asChild>
          <Link href={`/${locale}`}>{dict.checkout.browse}</Link>
        </Button>
      </div>
    );
  }

  const labels = t.status as Record<string, string>;
  const Chevron = locale === "ar" ? ChevronLeft : ChevronRight;
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((o) => {
        const r = o.restaurants;
        const count = o.order_items.reduce((n, i) => n + i.quantity, 0);
        const tone = o.status === "delivered" ? "success" : o.status === "cancelled" ? "alert" : "violet";
        return (
          <li key={o.id}>
            <Link
              href={`/${locale}/orders/${o.id}`}
              className="flex items-center gap-4 rounded-card border-2 border-line bg-card p-3 transition-colors hover:border-mint"
            >
              {r?.cover_path ? (
                <Image
                  src={r.cover_path}
                  alt=""
                  width={64}
                  height={64}
                  className="size-16 shrink-0 rounded-button object-cover"
                />
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{r ? (locale === "ar" ? r.name_ar : r.name_en) : ""}</span>
                  <Badge tone={tone}>{labels[o.status]}</Badge>
                </div>
                <span className="text-sm text-muted">
                  {formatDate(o.placed_at, locale)} ·{" "}
                  {fill(dict.cart.count, { n: formatNumber(count, locale) })} ·{" "}
                  {fill(t.orderNumber, { n: formatNumber(o.number, locale, { useGrouping: false }) })}
                </span>
              </div>
              <span className="font-extrabold">{formatEGP(o.total, locale)}</span>
              <Chevron aria-hidden="true" className="size-5 shrink-0 text-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
