import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bike, Radio, Settings2, Store } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { AppHeader } from "@/components/layout/app-header";
import { AdminLive } from "@/components/admin/admin-live";
import { loadAdminOverview } from "@/lib/admin/data";
import { formatEGP, formatNumber } from "@/lib/format";
import { formatTime } from "@/lib/orders/format";
import { cn, fill } from "@/lib/utils";

// Rendered behind a role guard, so it cannot be prerendered for instant navigation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.admin.title, robots: { index: false } };
}

export default async function AdminPage() {
  const dict = await getDictionary();
  return (
    <>
      <AppHeader title={dict.admin.title} path="/admin" />
      <main className="flex-1 bg-paper">
        <Suspense
          fallback={
            <div className="mx-auto grid max-w-[1400px] gap-4 px-6 py-6 md:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none"
                />
              ))}
            </div>
          }
        >
          <Content />
        </Suspense>
      </main>
    </>
  );
}

const STATUS_TONE: Record<string, string> = {
  placed: "bg-pink text-white",
  accepted: "bg-butter",
  preparing: "bg-butter",
  ready: "bg-mint",
  picked_up: "bg-violet text-mint",
  delivered: "bg-mint-soft text-mint-ink",
  cancelled: "bg-pink-soft text-pink-ink",
};

async function Content() {
  const [dict, locale, data] = await Promise.all([getDictionary(), getLocale(), loadAdminOverview()]);
  const t = dict.admin;
  const statusLabel = dict.orders.status as Record<string, string>;
  const name = (x: { ar: string; en: string } | null) => (x ? (locale === "ar" ? x.ar : x.en) : "—");
  const n = (v: number) => formatNumber(v, locale);
  const k = data.kpis;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 md:px-6">
      <AdminLive />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold md:text-3xl">{t.title}</h1>
        <Link
          href={`/${locale}/admin/manage`}
          className="inline-flex min-h-11 items-center gap-2 rounded-button bg-violet px-4 text-sm font-bold text-butter hover:bg-[#2a1860]"
        >
          <Settings2 aria-hidden="true" className="size-4" />
          {t.manage.link}
        </Link>
        <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-3 py-1 text-xs font-bold text-mint-ink">
          <Radio aria-hidden="true" className="size-3.5 animate-pulse motion-reduce:animate-none" />
          {dict.partner.live}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label={t.kpis.orders} value={n(k.ordersToday)} />
        <Kpi label={t.kpis.gmv} value={formatEGP(k.gmvToday, locale)} />
        <Kpi label={t.kpis.active} value={n(k.active)} />
        <Kpi label={t.kpis.couriers} value={`${n(k.couriersOnline)} / ${n(k.couriersTotal)}`} />
        <Kpi label={t.kpis.restaurants} value={`${n(k.restaurantsOpen)} / ${n(k.restaurantsTotal)}`} />
      </dl>

      <section aria-labelledby="orders-title" className="rounded-card border-2 border-line bg-card p-4">
        <h2 id="orders-title" className="mb-3 text-xl font-extrabold">
          {t.latestOrders}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b-2 border-line text-start text-muted">
                <th className="py-2 text-start font-semibold">{t.cols.order}</th>
                <th className="py-2 text-start font-semibold">{t.cols.restaurant}</th>
                <th className="py-2 text-start font-semibold">{t.cols.status}</th>
                <th className="py-2 text-start font-semibold">{t.cols.courier}</th>
                <th className="py-2 text-start font-semibold">{t.cols.total}</th>
                <th className="py-2 text-start font-semibold">{t.cols.time}</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id} className="border-b border-line/70">
                  <td className="py-2 font-bold" dir="ltr">
                    #{formatNumber(o.number, locale, { useGrouping: false })}
                  </td>
                  <td className="py-2">{name(o.restaurant)}</td>
                  <td className="py-2">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", STATUS_TONE[o.status])}>
                      {statusLabel[o.status] ?? o.status}
                    </span>
                  </td>
                  <td className="py-2 text-muted">{o.hasCourier ? t.assigned : "—"}</td>
                  <td className="py-2">{formatEGP(o.total, locale)}</td>
                  <td className="py-2 text-muted">{formatTime(o.placedAt, locale as Locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="couriers-title" className="rounded-card border-2 border-line bg-card p-4">
          <h2 id="couriers-title" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <Bike aria-hidden="true" className="size-5" />
            {t.couriers}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.couriers.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-button border-2 border-line p-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-3 shrink-0 rounded-full",
                    c.isOnline ? (c.busy ? "bg-butter ring-2 ring-violet" : "bg-mint") : "bg-line",
                  )}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-bold">{c.name || "—"}</span>
                  <span className="text-xs text-muted">
                    {dict.tracking.vehicle[c.vehicle]} ·{" "}
                    {c.isOnline ? (c.busy ? t.delivering : t.online) : t.offline}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="restaurants-title"
          className="rounded-card border-2 border-line bg-card p-4"
        >
          <h2 id="restaurants-title" className="mb-3 flex items-center gap-2 text-xl font-extrabold">
            <Store aria-hidden="true" className="size-5" />
            {t.restaurants}
          </h2>
          <ul className="flex flex-col divide-y divide-line/70">
            {data.restaurants.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <Link
                  href={`/${locale}/r/${r.slug}`}
                  className="min-w-0 flex-1 truncate font-bold hover:underline"
                >
                  {name(r.name)}
                </Link>
                <span className="text-xs text-muted">{name(r.zone)}</span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-bold",
                    r.status !== "approved"
                      ? "bg-butter"
                      : r.isOpen
                        ? "bg-mint-soft text-mint-ink"
                        : "bg-pink-soft text-pink-ink",
                  )}
                >
                  {r.status !== "approved"
                    ? fill(t.restaurantStatus, {
                        status: (t.statuses as Record<string, string>)[r.status] ?? r.status,
                      })
                    : r.isOpen
                      ? dict.partner.open
                      : dict.partner.closed}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border-2 border-line bg-card p-4">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="text-2xl font-extrabold">{value}</dd>
    </div>
  );
}
