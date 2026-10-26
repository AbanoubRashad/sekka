"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, Bike, ChefHat, Clock, PackageCheck, Radio, Store } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { partnerTransition, setItemAvailability, setRestaurantOpen } from "@/lib/partner/actions";
import type { PartnerCategory, PartnerOrder } from "@/lib/partner/data";
import { useLiveRefresh } from "@/lib/realtime/use-live-refresh";
import { playChime, useNow } from "@/lib/use-now";
import { formatEGP, formatNumber } from "@/lib/format";
import { formatTime } from "@/lib/orders/format";
import { minutesBetween } from "@/lib/time";
import { cn, fill } from "@/lib/utils";

type T = Dictionary["partner"];

type Props = {
  locale: Locale;
  t: T;
  restaurants: { slug: string; nameAr: string; nameEn: string }[];
  restaurant: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    isOpen: boolean;
    prepMinutes: number;
  };
  orders: PartnerOrder[];
  menu: PartnerCategory[];
  stats: { ordersToday: number; revenueToday: number; active: number };
};

const COLUMNS = [
  { key: "placed", statuses: ["placed"], icon: Bell },
  { key: "kitchen", statuses: ["accepted", "preparing"], icon: ChefHat },
  { key: "ready", statuses: ["ready"], icon: PackageCheck },
  { key: "out", statuses: ["picked_up"], icon: Bike },
] as const;

/** Live order board + menu availability for one restaurant. */
export function PartnerDashboard({ locale, t, restaurants, restaurant, orders, menu, stats }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "menu">("orders");
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const name = (x: { nameAr: string; nameEn: string }) => (locale === "ar" ? x.nameAr : x.nameEn);

  const onChange = useCallback((_: unknown, payload: { eventType: string; new: Record<string, unknown> }) => {
    if (payload.eventType === "INSERT" && typeof payload.new.id === "string") {
      playChime();
      const id = payload.new.id;
      setFresh((s) => new Set(s).add(id));
    }
  }, []);
  useLiveRefresh(
    `partner-${restaurant.id}`,
    [{ table: "orders", event: "*", filter: `restaurant_id=eq.${restaurant.id}` }],
    onChange,
  );

  // Show the count of new orders in the tab title.
  const waiting = orders.filter((o) => o.status === "placed").length;
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = waiting ? `(${waiting}) ${base}` : base;
  }, [waiting]);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-5 md:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold md:text-3xl">
          <Store aria-hidden="true" className="size-7" />
          {name(restaurant)}
        </h1>
        {restaurants.length > 1 ? (
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span className="sr-only">{t.switchRestaurant}</span>
            <select
              value={restaurant.slug}
              onChange={(e) => router.push(`/${locale}/partner?r=${e.target.value}`)}
              className="h-10 rounded-button border-2 border-line bg-card px-3"
            >
              {restaurants.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {name(r)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <OpenToggle restaurantId={restaurant.id} isOpen={restaurant.isOpen} t={t} />
        <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-3 py-1 text-xs font-bold text-mint-ink">
          <Radio aria-hidden="true" className="size-3.5 animate-pulse motion-reduce:animate-none" />
          {t.live}
        </span>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        <Stat label={t.stats.orders} value={formatNumber(stats.ordersToday, locale)} />
        <Stat label={t.stats.revenue} value={formatEGP(stats.revenueToday, locale)} />
        <Stat label={t.stats.active} value={formatNumber(stats.active, locale)} />
      </dl>

      <div role="tablist" aria-label={t.title} className="flex gap-2 border-b-2 border-line">
        {(["orders", "menu"] as const).map((key) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-0.5 border-b-4 px-4 py-2 font-bold transition-colors",
              tab === key ? "border-violet text-violet" : "border-transparent text-muted hover:text-violet",
            )}
          >
            {t.tabs[key]}
            {key === "orders" && waiting ? (
              <span className="ms-2 rounded-full bg-pink px-2 py-0.5 text-xs text-white">
                {formatNumber(waiting, locale)}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "orders" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const list = orders.filter((o) => (col.statuses as readonly string[]).includes(o.status));
            const Icon = col.icon;
            return (
              <section
                key={col.key}
                aria-labelledby={`col-${col.key}`}
                className={cn(
                  "flex min-w-0 flex-col gap-3 rounded-card p-3",
                  col.key === "placed" ? "bg-pink-soft/60" : "bg-card/60",
                )}
              >
                <h2 id={`col-${col.key}`} className="flex items-center gap-2 px-1 font-extrabold">
                  <Icon aria-hidden="true" className="size-5" />
                  {t.columns[col.key]}
                  <span className="ms-auto text-sm text-muted">{formatNumber(list.length, locale)}</span>
                </h2>
                {list.length ? (
                  list.map((o) => (
                    <OrderCard
                      key={o.id}
                      order={o}
                      locale={locale}
                      t={t}
                      defaultPrep={restaurant.prepMinutes}
                      fresh={fresh.has(o.id)}
                    />
                  ))
                ) : (
                  <p className="rounded-button border-2 border-dashed border-line p-6 text-center text-sm text-muted">
                    {t.empty}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <MenuAvailability menu={menu} locale={locale} t={t} />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card border-2 border-line bg-card p-3 md:p-4">
      <dt className="text-xs font-semibold text-muted md:text-sm">{label}</dt>
      <dd className="text-lg font-extrabold md:text-2xl">{value}</dd>
    </div>
  );
}

function OpenToggle({ restaurantId, isOpen, t }: { restaurantId: string; isOpen: boolean; t: T }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Optimistic value while the request runs; the server value wins afterwards.
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const open = optimistic ?? isOpen;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      disabled={pending}
      title={open ? t.openHint : t.closedHint}
      onClick={() =>
        start(async () => {
          const next = !open;
          setOptimistic(next);
          await setRestaurantOpen({ restaurantId, open: next });
          router.refresh();
          setOptimistic(null);
        })
      }
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border-2 px-2 pe-4 text-sm font-bold transition-colors",
        open ? "border-mint-ink bg-mint text-violet" : "border-line bg-card text-muted",
      )}
    >
      <span
        className={cn("relative h-6 w-10 rounded-full transition-colors", open ? "bg-violet" : "bg-line")}
      >
        <span
          className={cn(
            "absolute top-1 size-4 rounded-full bg-white transition-[inset-inline-start]",
            open ? "start-5" : "start-1",
          )}
        />
      </span>
      {open ? t.open : t.closed}
    </button>
  );
}

const PREP_CHOICES = [10, 15, 20, 30, 45];
const REASONS = ["busy", "item", "closing", "other"] as const;

function OrderCard({
  order,
  locale,
  t,
  defaultPrep,
  fresh,
}: {
  order: PartnerOrder;
  locale: Locale;
  t: T;
  defaultPrep: number;
  fresh: boolean;
}) {
  const router = useRouter();
  const now = useNow(30_000);
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [prep, setPrep] = useState(
    PREP_CHOICES.reduce((a, b) => (Math.abs(b - defaultPrep) < Math.abs(a - defaultPrep) ? b : a)),
  );
  const [reason, setReason] = useState<(typeof REASONS)[number]>("busy");

  const minutes = now ? minutesBetween(order.placedAt, now) : null;
  const ago =
    minutes === null
      ? formatTime(order.placedAt, locale)
      : minutes < 1
        ? t.justNow
        : fill(t.minutesAgo, { n: formatNumber(minutes, locale) });
  const readyBy =
    order.acceptedAt && order.prepMinutes
      ? formatTime(
          new Date(new Date(order.acceptedAt).getTime() + order.prepMinutes * 60000).toISOString(),
          locale,
        )
      : null;
  const late = order.status === "placed" && minutes !== null && minutes >= 5;

  function run(input: Parameters<typeof partnerTransition>[0]) {
    setError(false);
    start(async () => {
      const res = await partnerTransition(input);
      if (!res.ok) setError(true);
      router.refresh();
    });
  }

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-card border-2 bg-card p-4 shadow-sm",
        order.status === "placed" ? "border-pink" : "border-line",
        fresh && order.status === "placed" && "animate-[pulse_1.2s_ease-in-out_3] motion-reduce:animate-none",
      )}
    >
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-xl font-extrabold" dir="ltr">
          {fill(t.orderNo, { n: formatNumber(order.number, locale, { useGrouping: false }) })}
        </h3>
        <span
          className={cn("flex items-center gap-1 text-sm", late ? "font-bold text-pink-ink" : "text-muted")}
        >
          <Clock aria-hidden="true" className="size-4" />
          {ago}
        </span>
      </header>

      <ul className="flex flex-col gap-1.5 text-sm">
        {order.items.map((i) => (
          <li key={i.id}>
            <span className="font-extrabold">{formatNumber(i.quantity, locale)}× </span>
            {i.name}
            {i.options.length ? (
              <span className="block text-xs text-muted">
                {i.options.map((o) => (locale === "ar" ? o.ar : o.en)).join(" · ")}
              </span>
            ) : null}
            {i.notes ? (
              <span className="mt-0.5 block rounded bg-butter px-1.5 py-0.5 text-xs font-semibold">
                {t.notes}: {i.notes}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between border-t-2 border-line pt-2 text-sm">
        <span className="font-extrabold">{formatEGP(order.total, locale)}</span>
        <span className="text-muted">
          {order.paymentMethod === "cash" ? t.cash : t.paid}
          {order.area ? ` · ${order.area}` : ""}
        </span>
      </div>

      {order.status === "placed" && !rejecting ? (
        <div className="flex flex-col gap-2">
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1 text-xs font-bold text-muted">{t.prepTime}</legend>
            <div className="flex flex-wrap gap-1.5">
              {PREP_CHOICES.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={prep === m}
                  onClick={() => setPrep(m)}
                  className={cn(
                    "h-9 rounded-full border-2 px-3 text-sm font-bold",
                    prep === m ? "border-violet bg-violet text-butter" : "border-line bg-paper",
                  )}
                >
                  {fill(t.minutes, { n: formatNumber(m, locale) })}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={pending}
              onClick={() => run({ orderId: order.id, to: "accepted", prepMinutes: prep })}
            >
              {t.accept}
            </Button>
            <Button variant="danger" disabled={pending} onClick={() => setRejecting(true)}>
              {t.reject}
            </Button>
          </div>
        </div>
      ) : null}

      {order.status === "placed" && rejecting ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-bold">{t.rejectTitle}</legend>
          {REASONS.map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name={`reason-${order.id}`}
                checked={reason === r}
                onChange={() => setReason(r)}
                className="size-4 accent-[var(--violet)]"
              />
              {t.reasons[r]}
            </label>
          ))}
          <div className="flex gap-2">
            <Button
              variant="danger"
              className="flex-1"
              disabled={pending}
              onClick={() => run({ orderId: order.id, to: "cancelled", reason: t.reasons[reason] })}
            >
              {t.confirmReject}
            </Button>
            <Button variant="ghost" onClick={() => setRejecting(false)}>
              {t.back}
            </Button>
          </div>
        </fieldset>
      ) : null}

      {order.status === "accepted" || order.status === "preparing" ? (
        <div className="flex flex-col gap-2">
          {readyBy ? (
            <p className="text-xs font-semibold text-muted">{fill(t.readyBy, { t: readyBy })}</p>
          ) : null}
          {order.status === "accepted" ? (
            <Button
              variant="dark"
              disabled={pending}
              onClick={() => run({ orderId: order.id, to: "preparing" })}
            >
              {t.startPreparing}
            </Button>
          ) : (
            <Button disabled={pending} onClick={() => run({ orderId: order.id, to: "ready" })}>
              {t.markReady}
            </Button>
          )}
        </div>
      ) : null}

      {order.status === "ready" || order.status === "picked_up" ? (
        <p
          className={cn(
            "rounded-button px-3 py-2 text-center text-sm font-bold",
            order.status === "picked_up"
              ? "bg-mint-soft text-mint-ink"
              : order.hasCourier
                ? "bg-butter"
                : "bg-paper text-muted",
          )}
        >
          {order.status === "picked_up"
            ? t.withCourier
            : order.hasCourier
              ? t.courierComing
              : t.waitingCourier}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-semibold text-pink-ink">
          {t.error}
        </p>
      ) : null}
    </article>
  );
}

function MenuAvailability({ menu, locale, t }: { menu: PartnerCategory[]; locale: Locale; t: T }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const name = (x: { nameAr: string; nameEn: string }) => (locale === "ar" ? x.nameAr : x.nameEn);

  function toggle(itemId: string, available: boolean) {
    setOverrides((o) => ({ ...o, [itemId]: available }));
    start(async () => {
      const res = await setItemAvailability({ itemId, available });
      if (!res.ok) setOverrides((o) => ({ ...o, [itemId]: !available }));
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted">{t.menuHint}</p>
      {menu.map((c) => (
        <section key={c.id} className="rounded-card border-2 border-line bg-card p-4">
          <h2 className="mb-3 text-lg font-extrabold">{name(c)}</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {c.items.map((i) => {
              const available = overrides[i.id] ?? i.available;
              return (
                <li
                  key={i.id}
                  className={cn(
                    "flex items-center gap-3 rounded-button border-2 p-3",
                    available ? "border-line" : "border-pink bg-pink-soft/50",
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("truncate font-bold", !available && "line-through decoration-2")}>
                      {name(i)}
                    </span>
                    <span className="text-sm text-muted">{formatEGP(i.price, locale)}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={available}
                    aria-label={name(i)}
                    disabled={pending && overrides[i.id] !== undefined && overrides[i.id] !== i.available}
                    onClick={() => toggle(i.id, !available)}
                    className={cn(
                      "h-9 shrink-0 rounded-full px-3 text-sm font-bold",
                      available ? "bg-mint text-violet" : "bg-pink text-white",
                    )}
                  >
                    {available ? t.available : t.soldOut}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
