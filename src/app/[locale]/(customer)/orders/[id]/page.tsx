import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CircleCheck, CircleX, MapPin } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { SiteHeader } from "@/components/layout/site-header";
import { SignInPanel } from "@/components/auth/sign-in-panel";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { OrderLiveRefresh } from "@/components/orders/order-live-refresh";
import { OrderTracking, type TrackingData } from "@/components/tracking/order-tracking";
import { DemoDriver } from "@/components/demo/demo-driver";
import { RateOrder, RatedStars } from "@/components/orders/rate-order";
import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatEGP, formatNumber } from "@/lib/format";
import { lineName, type OrderStatus } from "@/lib/orders/format";
import { fill } from "@/lib/utils";

type Dict = Awaited<ReturnType<typeof getDictionary>>;
type Params = PageProps<"/[locale]/orders/[id]">["params"];

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.orders.title, robots: { index: false } };
}

export default async function OrderPage({ params, searchParams }: PageProps<"/[locale]/orders/[id]">) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-6 px-4 py-8 md:px-6">
        <Suspense
          fallback={
            <div className="h-[32rem] animate-pulse rounded-card bg-line/60 motion-reduce:animate-none" />
          }
        >
          <OrderContent params={params} searchParams={searchParams} locale={locale} dict={dict} />
        </Suspense>
      </main>
    </>
  );
}

type OptionSnapshot = { name_ar: string; name_en: string };

async function OrderContent({
  params,
  searchParams,
  locale,
  dict,
}: {
  params: Params;
  searchParams: PageProps<"/[locale]/orders/[id]">["searchParams"];
  locale: Locale;
  dict: Dict;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const demo = query.demo === "1";
  const t = dict.orders;
  const user = await getSessionUser();
  if (!user) {
    return (
      <section className="mx-auto w-full max-w-md rounded-card-lg border-2 border-line bg-card p-6">
        <h1 className="mb-6 text-2xl font-extrabold">{t.signInFirst}</h1>
        <SignInPanel locale={locale} t={dict.auth} next={`/${locale}/orders/${id}`} compact />
      </section>
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, number, status, subtotal, delivery_fee, discount, total, payment_method, address_snapshot, cancel_reason, placed_at, restaurants(name_ar, name_en, slug, cover_path), order_items(id, name_snapshot, names_snapshot, quantity, unit_price_snapshot, line_total, options_snapshot, notes), order_events(to_status, created_at), ratings(restaurant_stars, courier_stars, comment)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!order) {
    return (
      <div className="rounded-card border-2 border-line bg-card p-10 text-center">
        <p className="text-lg font-bold">{t.notFound}</p>
        <Link href={`/${locale}/orders`} className="mt-3 inline-block font-bold underline underline-offset-4">
          {t.backToOrders}
        </Link>
      </div>
    );
  }

  const [{ data: deliveryCode }, { data: trackingRaw }] = await Promise.all([
    supabase.rpc("order_delivery_code", { p_order_id: order.id }),
    supabase.rpc("order_tracking", { p_order_id: order.id }),
  ]);
  const tracking = trackingRaw as unknown as TrackingData | null;
  const status = order.status as OrderStatus;
  const restaurant = order.restaurants;
  const address = order.address_snapshot as Record<string, string | null>;
  const money = (p: number) => formatEGP(p, locale);
  const isOpen = status !== "delivered" && status !== "cancelled";
  const restaurantName = restaurant ? (locale === "ar" ? restaurant.name_ar : restaurant.name_en) : "";
  const courier = tracking?.courier ?? null;
  const rating = order.ratings;

  return (
    <>
      {isOpen ? <OrderLiveRefresh orderId={order.id} /> : null}
      {demo ? <DemoDriver orderId={order.id} locale={locale} t={dict.demo} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {fill(t.orderNumber, { n: formatNumber(order.number, locale, { useGrouping: false }) })}
          </p>
          <h1 className="text-3xl font-extrabold">
            {restaurant ? (locale === "ar" ? restaurant.name_ar : restaurant.name_en) : t.title}
          </h1>
        </div>
        <Link href={`/${locale}/orders`} className="font-bold underline underline-offset-4">
          {t.backToOrders}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex flex-col gap-6">
          {status === "cancelled" ? (
            <section className="flex gap-4 rounded-card bg-pink-soft p-5 text-pink-ink">
              <CircleX aria-hidden="true" className="size-8 shrink-0" />
              <div>
                <h2 className="text-xl font-extrabold">{(t.status as Record<string, string>).cancelled}</h2>
                <p className="mt-1">
                  {fill(t.cancelledBody, {
                    reason:
                      order.cancel_reason === "restaurant_timeout"
                        ? t.restaurantTimeout
                        : (order.cancel_reason ?? ""),
                  })}
                </p>
              </div>
            </section>
          ) : (
            <section className="relative overflow-hidden rounded-card bg-violet p-6 text-butter">
              <div className="flex items-start gap-4">
                <CircleCheck aria-hidden="true" className="size-9 shrink-0 text-mint" />
                <div>
                  <h2 className="text-2xl font-extrabold text-mint">
                    {status === "delivered"
                      ? t.deliveredTitle
                      : status === "placed"
                        ? t.placedTitle
                        : (t.status as Record<string, string>)[status]}
                  </h2>
                  <p className="mt-1 text-on-dark-muted">
                    {status === "delivered"
                      ? t.deliveredBody
                      : status === "placed"
                        ? t.placedBody
                        : (t.statusBody as Record<string, string>)[status]}
                  </p>
                </div>
              </div>
              {isOpen ? (
                <span className="absolute end-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">
                  <span className="size-2 animate-pulse rounded-full bg-mint motion-reduce:animate-none" />
                  {t.live}
                </span>
              ) : null}
            </section>
          )}

          {status === "delivered" && !rating ? (
            <RateOrder
              orderId={order.id}
              locale={locale}
              t={t.rate}
              restaurantName={restaurantName}
              courierName={courier ? courier.name : null}
            />
          ) : null}

          {rating ? (
            <section aria-labelledby="rated-title" className="rounded-card border-2 border-line bg-card p-5">
              <h2 id="rated-title" className="mb-3 text-xl font-extrabold">
                {t.rate.yourRating}
              </h2>
              <div className="flex flex-col gap-2">
                <RatedStars
                  stars={rating.restaurant_stars}
                  label={fill(t.rate.restaurant, { name: restaurantName })}
                  locale={locale}
                  t={t.rate}
                />
                {rating.courier_stars ? (
                  <RatedStars
                    stars={rating.courier_stars}
                    label={
                      courier?.name ? fill(t.rate.courier, { name: courier.name }) : t.rate.courierFallback
                    }
                    locale={locale}
                    t={t.rate}
                  />
                ) : null}
                {rating.comment ? (
                  <p className="mt-1 rounded-button bg-paper p-3 text-sm">“{rating.comment}”</p>
                ) : null}
              </div>
            </section>
          ) : null}

          {isOpen && tracking ? (
            <OrderTracking
              orderId={order.id}
              status={status}
              tracking={tracking}
              locale={locale}
              t={dict.tracking}
              addressLabel={address.label ?? ""}
            />
          ) : null}

          <section aria-labelledby="timeline-title" className="rounded-card border-2 border-line bg-card p-5">
            <h2 id="timeline-title" className="mb-4 text-xl font-extrabold">
              {t.timeline}
            </h2>
            <StatusTimeline locale={locale} t={t} status={status} events={order.order_events} />
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          {isOpen ? (
            <section className="rounded-card border-2 border-dashed border-violet bg-card p-5 text-center">
              <h2 className="text-sm font-bold text-muted">{t.deliveryCode}</h2>
              <p className="my-1 font-mono text-4xl font-extrabold tracking-[0.3em]" dir="ltr">
                {deliveryCode}
              </p>
              <p className="text-sm text-muted">{t.deliveryCodeHint}</p>
            </section>
          ) : null}

          <section className="rounded-card border-2 border-line bg-card p-5">
            <h2 className="mb-2 flex items-center gap-2 font-extrabold">
              <MapPin aria-hidden="true" className="size-4" />
              {t.address}
            </h2>
            <p className="font-bold">{address.label}</p>
            <p className="text-sm text-muted">
              {[address.building, address.floor, address.apartment].filter(Boolean).join("، ")}
            </p>
            {address.landmark ? <p className="text-xs text-muted">{address.landmark}</p> : null}
          </section>

          <section className="rounded-card border-2 border-line bg-card p-5">
            <div className="mb-3 flex items-center gap-3">
              {restaurant?.cover_path ? (
                <Image
                  src={restaurant.cover_path}
                  alt=""
                  width={44}
                  height={44}
                  className="size-11 rounded-xl object-cover"
                />
              ) : null}
              <h2 className="font-extrabold">{t.receipt}</h2>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {order.order_items.map((line) => {
                const options = (line.options_snapshot as OptionSnapshot[] | null) ?? [];
                return (
                  <li key={line.id} className="flex justify-between gap-3">
                    <span>
                      <span className="font-bold">{formatNumber(line.quantity, locale)}× </span>
                      {lineName(line, locale)}
                      {options.length || line.notes ? (
                        <span className="block text-xs text-muted">
                          {[...options.map((o) => (locale === "ar" ? o.name_ar : o.name_en)), line.notes]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0">{money(line.line_total)}</span>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-3 flex flex-col gap-1.5 border-t-2 border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">{dict.cart.items}</dt>
                <dd>{money(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{dict.cart.delivery}</dt>
                <dd>{money(order.delivery_fee)}</dd>
              </div>
              {order.discount > 0 ? (
                <div className="flex justify-between font-semibold text-mint-ink">
                  <dt>{t.discount}</dt>
                  <dd>−{money(order.discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t-2 border-line pt-2 text-lg font-extrabold">
                <dt>{dict.cart.total}</dt>
                <dd>{money(order.total)}</dd>
              </div>
              <div className="flex justify-between text-muted">
                <dt>{t.payment}</dt>
                <dd>{t.cash}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
