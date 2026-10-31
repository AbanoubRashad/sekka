"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Bike, MapPin, Navigation, Package, Power, ShieldAlert, Store } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { DeliveryMap, type Point } from "@/components/tracking/delivery-map";
import {
  claimOrder,
  courierStep,
  fetchAvailable,
  reportLocation,
  setOnline,
  type AvailableOrder,
} from "@/lib/courier/actions";
import type { ActiveDelivery } from "@/lib/courier/data";
import { useLiveRefresh } from "@/lib/realtime/use-live-refresh";
import { formatEGP, formatNumber } from "@/lib/format";
import { cn, fill } from "@/lib/utils";

type T = Dictionary["courier"];

type Props = {
  locale: Locale;
  t: T;
  courier: { id: string; isOnline: boolean; status: "pending" | "approved" | "suspended" };
  active: ActiveDelivery | null;
  stats: { earningsToday: number; deliveriesToday: number };
};

const km = (m: number, locale: Locale) =>
  formatNumber(Math.max(0.1, m / 1000), locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** The courier's phone screen: go online, take an order, pick it up, deliver it. */
export function CourierApp({ locale, t, courier, active, stats }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [optimisticOnline, setOptimisticOnline] = useState<boolean | null>(null);
  const online = optimisticOnline ?? courier.isOnline;

  // Status changes on my delivery (e.g. the restaurant marks it ready) refresh the screen.
  useLiveRefresh(
    `courier-${courier.id}`,
    active ? [{ table: "orders", event: "UPDATE", filter: `id=eq.${active.id}` }] : [],
  );

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-5">
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-card bg-white/5 p-4">
          <dt className="text-sm text-on-dark-muted">{t.stats.earnings}</dt>
          <dd className="text-2xl font-extrabold text-mint">{formatEGP(stats.earningsToday, locale)}</dd>
        </div>
        <div className="rounded-card bg-white/5 p-4">
          <dt className="text-sm text-on-dark-muted">{t.stats.deliveries}</dt>
          <dd className="text-2xl font-extrabold">{formatNumber(stats.deliveriesToday, locale)}</dd>
        </div>
      </dl>

      {!active && courier.status !== "approved" ? (
        <p
          role="status"
          className="flex items-start gap-3 rounded-card bg-white/10 p-5 font-bold text-butter"
        >
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-pink" />
          {t.notApproved[courier.status]}
        </p>
      ) : !active ? (
        <button
          type="button"
          role="switch"
          aria-checked={online}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const next = !online;
              setOptimisticOnline(next);
              await setOnline(next);
              router.refresh();
              setOptimisticOnline(null);
            })
          }
          className={cn(
            "flex min-h-20 items-center gap-4 rounded-card px-5 text-start transition-colors",
            online ? "bg-mint text-violet" : "bg-white/10 text-butter",
          )}
        >
          <span
            className={cn(
              "flex size-12 items-center justify-center rounded-full",
              online ? "bg-violet text-mint" : "bg-white/10",
            )}
          >
            <Power aria-hidden="true" className="size-6" />
          </span>
          <span className="flex flex-col">
            <span className="text-xl font-extrabold">{online ? t.online : t.offline}</span>
            <span className={cn("text-sm", online ? "text-violet/70" : "text-on-dark-muted")}>
              {online ? t.goOffline : t.goOnline}
            </span>
          </span>
        </button>
      ) : null}

      {active ? (
        <ActiveJob delivery={active} locale={locale} t={t} />
      ) : courier.status !== "approved" ? null : online ? (
        <AvailableList locale={locale} t={t} />
      ) : (
        <p className="rounded-card border-2 border-dashed border-courier-line p-8 text-center text-on-dark-muted">
          {t.offlineHint}
        </p>
      )}

      {online ? <LocationSharing activeId={active?.id ?? null} t={t} /> : null}
    </div>
  );
}

function AvailableList({ locale, t }: { locale: Locale; t: T }) {
  const router = useRouter();
  const [orders, setOrders] = useState<AvailableOrder[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const load = useCallback(async () => setOrders(await fetchAvailable()), []);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const list = await fetchAvailable();
      if (alive) setOrders(list);
    };
    void tick();
    // Unassigned orders aren't visible to couriers through RLS, so poll the RPC.
    const id = setInterval(tick, 8000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <section aria-labelledby="available-title" className="flex flex-col gap-3">
      <h2 id="available-title" className="text-lg font-extrabold">
        {t.available}
      </h2>
      {message ? (
        <p role="alert" className="rounded-button bg-pink-soft px-3 py-2 font-bold text-pink-ink">
          {message}
        </p>
      ) : null}
      {orders === null ? (
        <div className="h-36 animate-pulse rounded-card bg-white/5 motion-reduce:animate-none" />
      ) : orders.length === 0 ? (
        <p className="rounded-card border-2 border-dashed border-courier-line p-8 text-center text-on-dark-muted">
          {t.none}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id} data-order-id={o.id} className="flex flex-col gap-3 rounded-card bg-white/5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col">
                  <span className="flex items-center gap-2 text-lg font-extrabold">
                    <Store aria-hidden="true" className="size-5 text-mint" />
                    {locale === "ar" ? o.restaurant_ar : o.restaurant_en}
                  </span>
                  <span className="text-sm text-on-dark-muted">
                    {(locale === "ar" ? o.zone_ar : o.zone_en) ?? ""} ·{" "}
                    {fill(t.items, { n: formatNumber(o.items, locale) })}
                  </span>
                </div>
                <span className="rounded-full bg-mint px-3 py-1 text-sm font-extrabold whitespace-nowrap text-violet">
                  {fill(t.payout, { amount: formatEGP(o.payout, locale) })}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-on-dark-muted">
                {o.pickup_m !== null ? (
                  <span>{fill(t.pickupDistance, { km: km(o.pickup_m, locale) })}</span>
                ) : null}
                <span>{fill(t.trip, { km: km(o.trip_m, locale) })}</span>
                <span>
                  {o.payment_method === "cash"
                    ? fill(t.collect, { amount: formatEGP(o.total, locale) })
                    : t.prepaid}
                </span>
              </div>
              <Button
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    setMessage(null);
                    const res = await claimOrder(o.id);
                    if (!res.ok) {
                      setMessage(res.error === "taken" ? t.taken : res.error === "busy" ? t.busy : t.error);
                      await load();
                      return;
                    }
                    router.refresh();
                  })
                }
              >
                {t.claim}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ActiveJob({ delivery, locale, t }: { delivery: ActiveDelivery; locale: Locale; t: T }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<Point | null>(delivery.courier);
  const [simulating, setSimulating] = useState(false);
  const simTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pickedUp = delivery.status === "picked_up";
  const target = pickedUp ? delivery.dropoff : delivery.pickup;
  const address = delivery.address;

  useEffect(
    () => () => {
      if (simTimer.current) clearInterval(simTimer.current);
    },
    [],
  );

  /** Demo helper: drive towards the next stop in ~20 steps, reporting each position. */
  function simulate() {
    if (simTimer.current) clearInterval(simTimer.current);
    const from = me ?? {
      lat: delivery.pickup.lat + (pickedUp ? 0 : 0.008),
      lng: delivery.pickup.lng + (pickedUp ? 0 : 0.006),
    };
    const steps = 20;
    let i = 0;
    setSimulating(true);
    simTimer.current = setInterval(() => {
      i += 1;
      const k = i / steps;
      const p = { lat: from.lat + (target.lat - from.lat) * k, lng: from.lng + (target.lng - from.lng) * k };
      setMe(p);
      void reportLocation({ lat: p.lat, lng: p.lng, speed: 8 });
      if (i >= steps && simTimer.current) {
        clearInterval(simTimer.current);
        simTimer.current = null;
        setSimulating(false);
      }
    }, 1500);
  }

  const statusText = delivery.status === "ready" ? t.ready : pickedUp ? t.onTheWay : t.waiting;

  return (
    <section aria-labelledby="active-title" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="active-title" className="text-lg font-extrabold">
          {t.activeTitle}
        </h2>
        <span className="text-sm text-on-dark-muted" dir="ltr">
          #{formatNumber(delivery.number, locale, { useGrouping: false })}
        </span>
      </div>

      <p
        role="status"
        className={cn(
          "rounded-card px-4 py-3 text-center text-lg font-extrabold",
          delivery.status === "ready" ? "bg-mint text-violet" : "bg-white/10",
        )}
      >
        {statusText}
      </p>

      <DeliveryMap
        pickup={delivery.pickup}
        dropoff={delivery.dropoff}
        courier={me}
        labels={{
          pickup: locale === "ar" ? delivery.restaurant.nameAr : delivery.restaurant.nameEn,
          dropoff: address.label ?? t.dropoffAt,
          courier: t.title,
        }}
        className="h-64 border-courier-line"
      />

      <ol className="flex flex-col gap-3">
        <li className={cn("flex gap-3 rounded-card bg-white/5 p-4", pickedUp && "opacity-50")}>
          <Store aria-hidden="true" className="mt-1 size-5 shrink-0 text-pink" />
          <div className="flex flex-col">
            <span className="text-xs text-on-dark-muted">{t.pickupAt}</span>
            <span className="font-extrabold">
              {locale === "ar" ? delivery.restaurant.nameAr : delivery.restaurant.nameEn}
            </span>
            <span className="text-sm text-on-dark-muted">
              {delivery.items
                .map((i) => `${formatNumber(i.quantity, locale)}× ${i.name[locale]}`)
                .join(locale === "ar" ? "، " : ", ")}
            </span>
          </div>
        </li>
        <li className="flex gap-3 rounded-card bg-white/5 p-4">
          <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0 text-mint" />
          <div className="flex flex-col">
            <span className="text-xs text-on-dark-muted">{t.dropoffAt}</span>
            <span className="font-extrabold">{address.label}</span>
            <span className="text-sm text-on-dark-muted">
              {[address.building, address.floor, address.apartment].filter(Boolean).join("، ")}
            </span>
            {address.landmark ? <span className="text-xs text-on-dark-muted">{address.landmark}</span> : null}
          </div>
        </li>
        <li className="flex items-center gap-3 rounded-card bg-butter p-4 text-violet">
          <Banknote aria-hidden="true" className="size-5 shrink-0" />
          <span className="font-extrabold">
            {delivery.paymentMethod === "cash"
              ? fill(t.collect, { amount: formatEGP(delivery.total, locale) })
              : t.prepaid}
          </span>
        </li>
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="border-courier-line text-butter hover:bg-white/10">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`}
            target="_blank"
            rel="noreferrer"
          >
            <Navigation aria-hidden="true" className="size-4" />
            {t.openMap}
          </a>
        </Button>
        <Button
          variant="ghost"
          className="text-butter hover:bg-white/10"
          disabled={simulating}
          onClick={simulate}
        >
          <Bike aria-hidden="true" className="size-4" />
          {simulating ? t.simulating : t.simulate}
        </Button>
      </div>

      {delivery.status === "ready" ? (
        <Button
          size="lg"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await courierStep({ orderId: delivery.id, to: "picked_up" });
              if (!res.ok) setError(t.error);
              router.refresh();
            })
          }
        >
          <Package aria-hidden="true" className="size-5" />
          {t.pickedUp}
        </Button>
      ) : null}

      {pickedUp ? (
        <form
          className="flex flex-col gap-2 rounded-card bg-white/5 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setError(null);
              const res = await courierStep({ orderId: delivery.id, to: "delivered", code });
              if (!res.ok) return setError(res.error === "code" ? t.codeWrong : t.error);
              router.refresh();
            });
          }}
        >
          <label htmlFor="delivery-code" className="font-bold">
            {t.codeLabel}
          </label>
          <input
            id="delivery-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{4}"
            maxLength={4}
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className="h-14 rounded-button border-2 border-courier-line bg-transparent text-center font-mono text-3xl tracking-[0.5em] text-butter focus:border-mint focus:outline-none"
          />
          <Button type="submit" size="lg" disabled={pending || code.length !== 4}>
            {t.deliver}
          </Button>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-button bg-pink-soft px-3 py-2 font-bold text-pink-ink">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/** Sends the phone's position every ~10 s while online (if the browser allows it). */
function LocationSharing({ activeId, t }: { activeId: string | null; t: T }) {
  const [state, setState] = useState<"on" | "off" | "pending">("pending");
  const last = useRef(0);
  useEffect(() => {
    if (!("geolocation" in navigator)) {
      const id = setTimeout(() => setState("off"), 0);
      return () => clearTimeout(id);
    }
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        setState("on");
        const now = Date.now();
        if (now - last.current < 10_000) return;
        last.current = now;
        void reportLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
        });
      },
      () => setState("off"),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [activeId]);

  if (state === "pending") return null;
  return (
    <p className={cn("text-center text-sm", state === "on" ? "text-mint" : "text-on-dark-muted")}>
      {state === "on" ? t.sharing : t.locationOff}
    </p>
  );
}
