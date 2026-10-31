"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, CheckCircle2, MapPinned, PauseCircle, RotateCcw, Store } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveZone, setCourierStatus, setRestaurantStatus } from "@/lib/admin/actions";
import { formatEGP } from "@/lib/format";
import { cn, fill } from "@/lib/utils";

// Leaflet touches `window`, so the map loads on the client only.
const ZonesMap = dynamic(() => import("@/components/admin/zones-map").then((m) => m.ZonesMap), {
  ssr: false,
  loading: () => (
    <div className="h-80 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none lg:h-full" />
  ),
});

type T = Dictionary["admin"];
type Status = "pending" | "approved" | "suspended";
type Localized = { ar: string; en: string };

export type ManageRestaurant = {
  id: string;
  slug: string;
  name: Localized;
  zone: Localized | null;
  owner: string;
  status: Status;
};
export type ManageCourier = {
  id: string;
  name: string;
  vehicle: "motorbike" | "bicycle" | "car";
  plate: string | null;
  status: Status;
  online: boolean;
};
type VehicleLabels = Record<ManageCourier["vehicle"], string>;
export type ManageZone = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  baseFee: number;
  perKmFee: number;
  isActive: boolean;
};

const STATUS_TONE: Record<Status, string> = {
  pending: "bg-butter",
  approved: "bg-mint-soft text-mint-ink",
  suspended: "bg-pink-soft text-pink-ink",
};

export function AdminManage({
  locale,
  t,
  restaurants,
  couriers,
  vehicles,
  zones,
}: {
  locale: Locale;
  t: T;
  restaurants: ManageRestaurant[];
  couriers: ManageCourier[];
  vehicles: VehicleLabels;
  zones: ManageZone[];
}) {
  const m = t.manage;
  const [selected, setSelected] = useState<string | null>(zones[0]?.slug ?? null);
  const pick = (x: Localized | null) => (x ? x[locale] : "—");
  const pending = restaurants.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 md:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold md:text-3xl">{m.title}</h1>
        <Link href={`/${locale}/admin`} className="ms-auto font-bold underline underline-offset-4">
          {m.back}
        </Link>
      </div>

      {/* approvals */}
      <section aria-labelledby="approvals-title" className="rounded-card border-2 border-line bg-card p-4">
        <h2 id="approvals-title" className="flex items-center gap-2 text-xl font-extrabold">
          <Store aria-hidden="true" className="size-5" />
          {m.approvals}
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">{m.approvalsHint}</p>
        {pending === 0 ? (
          <p className="mb-3 rounded-button bg-mint-soft p-3 text-sm font-bold text-mint-ink">
            {m.noPending}
          </p>
        ) : null}
        <ul className="grid gap-2 md:grid-cols-2">
          {restaurants.map((r) => (
            <RestaurantRow key={r.id} r={r} locale={locale} t={t} zone={pick(r.zone)} />
          ))}
        </ul>
      </section>

      {/* couriers */}
      <section aria-labelledby="couriers-title" className="rounded-card border-2 border-line bg-card p-4">
        <h2 id="couriers-title" className="flex items-center gap-2 text-xl font-extrabold">
          <Bike aria-hidden="true" className="size-5" />
          {m.couriers}
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">{m.couriersHint}</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {couriers.map((c) => (
            <CourierRow key={c.id} c={c} t={t} vehicle={vehicles[c.vehicle]} />
          ))}
        </ul>
      </section>

      {/* zones */}
      <section aria-labelledby="zones-title" className="rounded-card border-2 border-line bg-card p-4">
        <h2 id="zones-title" className="flex items-center gap-2 text-xl font-extrabold">
          <MapPinned aria-hidden="true" className="size-5" />
          {m.zones}
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">{m.zonesHint}</p>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col gap-2">
            {zones.map((z) => (
              <ZoneCard
                key={z.id}
                zone={z}
                open={selected === z.slug}
                onOpen={() => setSelected(z.slug)}
                locale={locale}
                t={t}
              />
            ))}
          </div>
          <ZonesMap
            zones={zones.map((z) => ({
              slug: z.slug,
              label: locale === "ar" ? z.nameAr : z.nameEn,
              isActive: z.isActive,
            }))}
            selected={selected}
            onSelect={setSelected}
            label={m.mapLabel}
          />
        </div>
      </section>
    </div>
  );
}

function RestaurantRow({ r, locale, t, zone }: { r: ManageRestaurant; locale: Locale; t: T; zone: string }) {
  const m = t.manage;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);

  function setStatus(status: Status) {
    setError(false);
    start(async () => {
      const res = await setRestaurantStatus({ restaurantId: r.id, status });
      if (!res.ok) return setError(true);
      router.refresh();
    });
  }

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-button border-2 p-3",
        r.status === "pending" ? "border-violet border-dashed bg-butter/40" : "border-line",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-bold">{r.name[locale]}</span>
        <span className="text-xs text-muted">
          {zone}
          {r.owner ? ` · ${fill(m.owner, { name: r.owner })}` : ""}
        </span>
      </span>
      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", STATUS_TONE[r.status])}>
        {(t.statuses as Record<Status, string>)[r.status]}
      </span>
      <div className="flex gap-1.5">
        {r.status === "approved" ? (
          <Button size="sm" variant="danger" disabled={pending} onClick={() => setStatus("suspended")}>
            <PauseCircle aria-hidden="true" className="size-4" />
            {m.suspend}
            <span className="sr-only"> {r.name[locale]}</span>
          </Button>
        ) : (
          <Button size="sm" disabled={pending} onClick={() => setStatus("approved")}>
            {r.status === "pending" ? (
              <CheckCircle2 aria-hidden="true" className="size-4" />
            ) : (
              <RotateCcw aria-hidden="true" className="size-4" />
            )}
            {r.status === "pending" ? m.approve : m.reinstate}
            <span className="sr-only"> {r.name[locale]}</span>
          </Button>
        )}
        <Button size="sm" variant="ghost" asChild>
          <Link href={`/${locale}/r/${r.slug}`}>{m.view}</Link>
        </Button>
      </div>
      {error ? (
        <p role="alert" className="w-full text-sm font-semibold text-pink-ink">
          {m.failed}
        </p>
      ) : null}
    </li>
  );
}

function CourierRow({ c, t, vehicle }: { c: ManageCourier; t: T; vehicle: string }) {
  const m = t.manage;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);

  function setStatus(status: Status) {
    setError(false);
    start(async () => {
      const res = await setCourierStatus({ courierId: c.id, status });
      if (!res.ok) return setError(true);
      router.refresh();
    });
  }

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-button border-2 p-3",
        c.status === "pending" ? "border-violet border-dashed bg-butter/40" : "border-line",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2 truncate font-bold">
          {c.name}
          {c.online ? (
            <span className="rounded-full bg-mint-soft px-2 py-0.5 text-xs text-mint-ink">{m.onlineNow}</span>
          ) : null}
        </span>
        <span className="text-xs text-muted">
          {vehicle}
          {c.plate ? ` · ${fill(m.plate, { plate: c.plate })}` : ""}
        </span>
      </span>
      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", STATUS_TONE[c.status])}>
        {(t.statuses as Record<Status, string>)[c.status]}
      </span>
      {c.status === "approved" ? (
        <Button size="sm" variant="danger" disabled={pending} onClick={() => setStatus("suspended")}>
          <PauseCircle aria-hidden="true" className="size-4" />
          {m.suspend}
          <span className="sr-only"> {c.name}</span>
        </Button>
      ) : (
        <Button size="sm" disabled={pending} onClick={() => setStatus("approved")}>
          {c.status === "pending" ? (
            <CheckCircle2 aria-hidden="true" className="size-4" />
          ) : (
            <RotateCcw aria-hidden="true" className="size-4" />
          )}
          {c.status === "pending" ? m.approve : m.reinstate}
          <span className="sr-only"> {c.name}</span>
        </Button>
      )}
      {error ? (
        <p role="alert" className="w-full text-sm font-semibold text-pink-ink">
          {m.failed}
        </p>
      ) : null}
    </li>
  );
}

function ZoneCard({
  zone,
  open,
  onOpen,
  locale,
  t,
}: {
  zone: ManageZone;
  open: boolean;
  onOpen: () => void;
  locale: Locale;
  t: T;
}) {
  const m = t.manage;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [active, setActive] = useState(zone.isActive);
  const [base, setBase] = useState(String(zone.baseFee / 100));
  const [perKm, setPerKm] = useState(String(zone.perKmFee / 100));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const name = locale === "ar" ? zone.nameAr : zone.nameEn;
  const toPiasters = (v: string) => Math.round(Number(v.replace(",", ".")) * 100);
  const exampleFee = toPiasters(base) + toPiasters(perKm) * 3;

  function submit(form: FormData) {
    setMessage(null);
    start(async () => {
      const res = await saveZone({
        id: zone.id,
        nameAr: String(form.get("nameAr") ?? ""),
        nameEn: String(form.get("nameEn") ?? ""),
        baseFee: toPiasters(base),
        perKmFee: toPiasters(perKm),
        isActive: active,
      });
      setMessage(res.ok ? { ok: true, text: m.saved } : { ok: false, text: m.failed });
      if (res.ok) router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={fill(m.edit, { name })}
        className="flex min-h-14 items-center gap-3 rounded-button border-2 border-line p-3 text-start hover:border-violet"
      >
        <span
          aria-hidden="true"
          className={cn(
            "size-3 shrink-0 rounded-full",
            zone.isActive ? "bg-mint ring-2 ring-mint-ink" : "bg-pink",
          )}
        />
        <span className="flex-1 font-bold">{name}</span>
        <span className="text-sm text-muted">
          {fill(m.feeSummary, {
            base: formatEGP(zone.baseFee, locale),
            perKm: formatEGP(zone.perKmFee, locale),
          })}
        </span>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-bold",
            zone.isActive ? "bg-mint-soft text-mint-ink" : "bg-pink-soft text-pink-ink",
          )}
        >
          {zone.isActive ? m.active : m.inactive}
        </span>
      </button>
    );
  }

  return (
    <form
      action={submit}
      aria-label={name}
      className="flex flex-col gap-3 rounded-button border-2 border-violet bg-paper p-4"
    >
      <div className="flex items-center gap-3">
        <h3 className="flex-1 text-lg font-extrabold">{name}</h3>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
          <input
            type="checkbox"
            role="switch"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            aria-describedby={`${zone.id}-active-hint`}
            className="size-5 accent-[var(--violet)]"
          />
          {active ? m.active : m.inactive}
        </label>
      </div>
      <p id={`${zone.id}-active-hint`} className="-mt-2 text-xs text-muted">
        {m.activeHint}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label={m.nameAr}
          name="nameAr"
          defaultValue={zone.nameAr}
          required
          maxLength={60}
          dir="rtl"
          lang="ar"
        />
        <Input
          label={m.nameEn}
          name="nameEn"
          defaultValue={zone.nameEn}
          required
          maxLength={60}
          dir="ltr"
          lang="en"
        />
        <Input
          label={m.baseFee}
          value={base}
          onChange={(e) => setBase(e.target.value)}
          inputMode="decimal"
          pattern="[0-9]+([.,][0-9]{1,2})?"
          required
          dir="ltr"
        />
        <Input
          label={m.perKmFee}
          value={perKm}
          onChange={(e) => setPerKm(e.target.value)}
          inputMode="decimal"
          pattern="[0-9]+([.,][0-9]{1,2})?"
          required
          dir="ltr"
        />
      </div>
      <p className="rounded-button bg-card px-3 py-2 text-sm font-semibold">
        {fill(m.example, { fee: Number.isFinite(exampleFee) ? formatEGP(exampleFee, locale) : "—" })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="dark" disabled={pending}>
          {pending ? m.saving : m.save}
        </Button>
        <p
          role="status"
          className={cn(
            "text-sm font-bold",
            message?.ok ? "text-mint-ink" : "text-pink-ink",
            !message && "hidden",
          )}
        >
          {message?.text}
        </p>
      </div>
    </form>
  );
}
