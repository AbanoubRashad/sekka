"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard, MapPin, Plus, TicketPercent, X } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CartPanel } from "@/components/cart/cart-panel";
import { cartTotals, emptyCart } from "@/lib/cart/cart-logic";
import { setCart, useCart } from "@/lib/cart/cart-store";
import {
  addAddressAction,
  checkPromoAction,
  placeOrderAction,
  quoteDeliveryAction,
  type PromoResult,
  type QuoteResult,
} from "@/lib/orders/actions";
import type { OrderError } from "@/lib/orders/errors";
import { formatEGP } from "@/lib/format";
import { zoneAt, zoneCenter, zones as zoneShapes } from "@/lib/zones";
import { LocationPicker, type LatLng } from "@/components/checkout/location-picker";
import { cn, fill } from "@/lib/utils";

export type CheckoutAddress = {
  id: string;
  label: string;
  building: string | null;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
  isDefault: boolean;
};

type CheckoutFormProps = {
  locale: Locale;
  t: Pick<Dictionary, "checkout" | "cart">;
  addresses: CheckoutAddress[];
  zones: { slug: string; name: string }[];
};

export function CheckoutForm({ locale, t, addresses, zones }: CheckoutFormProps) {
  const router = useRouter();
  const cart = useCart();
  const tc = t.checkout;
  const [addressId, setAddressId] = useState(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? null,
  );
  const [adding, setAdding] = useState(addresses.length === 0);
  const [error, setError] = useState<OrderError | "noAddress" | "addressFailed" | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [pending, startTransition] = useTransition();
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [zoneSlug, setZoneSlug] = useState(zones[0]?.slug ?? "");
  const [pin, setPin] = useState<LatLng>(() => centerOf(zones[0]?.slug));
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [checkingPromo, startPromoCheck] = useTransition();
  const restaurantId = cart.restaurant?.id;

  // Ask the database for the exact delivery fee whenever the address changes.
  useEffect(() => {
    if (!restaurantId || !addressId) return;
    let stale = false;
    quoteDeliveryAction({ restaurantId, addressId }).then((q) => {
      if (!stale) setQuote(q);
    });
    return () => {
      stale = true;
    };
  }, [restaurantId, addressId]);

  const base = cartTotals(cart);
  const exactFee = quote?.ok && quote.inZone ? quote.fee : undefined;
  const fee = exactFee ?? base.deliveryFee;
  const appliedCode = promo?.ok ? promo.code : null;
  // A code that was only short of the minimum is kept too, so it applies once the cart is big enough.
  const watchedCode = appliedCode ?? (promo && !promo.ok && promo.error === "promo_min" ? promoInput.trim() : null);

  // Re-check the code when the cart or fee changes (the discount or minimum may move).
  useEffect(() => {
    if (!watchedCode) return;
    let stale = false;
    checkPromoAction({ code: watchedCode, subtotal: base.subtotal, deliveryFee: fee }).then((p) => {
      if (!stale) setPromo(p);
    });
    return () => {
      stale = true;
    };
  }, [watchedCode, base.subtotal, fee]);

  const discount = promo?.ok ? promo.discount : 0;
  const total = base.subtotal + fee - discount;
  const belowMinimum = base.belowMinimum;
  const outsideZone = quote?.ok === true && !quote.inZone;

  if (!cart.restaurant || !cart.lines.length) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-card border-2 border-line bg-card p-10 text-center">
        <p className="text-xl font-bold">{t.cart.empty}</p>
        <Button asChild>
          <Link href={`/${locale}`}>{tc.browse}</Link>
        </Button>
      </div>
    );
  }
  const restaurant = cart.restaurant;

  function placeOrder() {
    if (!addressId) return setError("noAddress");
    setError(null);
    startTransition(async () => {
      const result = await placeOrderAction({
        restaurantId: restaurant.id,
        addressId,
        paymentMethod: "cash",
        idempotencyKey,
        locale,
        promoCode: appliedCode ?? undefined,
        items: cart.lines.map((l) => ({
          itemId: l.itemId,
          quantity: l.quantity,
          optionIds: l.options.map((o) => o.id),
          notes: l.notes,
        })),
      });
      if (!result.ok) return setError(result.error);
      setCart(emptyCart);
      router.push(`/${locale}/orders/${result.orderId}`);
    });
  }

  function saveAddress(form: FormData) {
    startTransition(async () => {
      const result = await addAddressAction({
        label: String(form.get("label") ?? ""),
        zoneSlug: String(form.get("zone") ?? ""),
        building: String(form.get("building") ?? ""),
        floor: String(form.get("floor") ?? ""),
        apartment: String(form.get("apartment") ?? ""),
        landmark: String(form.get("landmark") ?? ""),
        lat: pin.lat,
        lng: pin.lng,
      });
      if (!result.ok) return setError("addressFailed");
      setError(null);
      setAdding(false);
      setAddressId(result.addressId);
      router.refresh();
    });
  }

  function applyPromo(form: FormData) {
    const code = String(form.get("promo") ?? "").trim();
    if (!code) return;
    startPromoCheck(async () => {
      setPromo(await checkPromoAction({ code, subtotal: base.subtotal, deliveryFee: fee }));
    });
  }

  function removePromo() {
    setPromo(null);
    setPromoInput("");
  }

  function pickZone(slug: string) {
    setZoneSlug(slug);
    setPin(centerOf(slug));
  }

  function movePin(point: LatLng) {
    setPin(point);
    const inside = zoneAt(point.lat, point.lng);
    if (inside && zones.some((z) => z.slug === inside.slug)) setZoneSlug(inside.slug);
  }

  const shownError = error ?? (outsideZone ? "outside_zone" : null);
  const errorText = shownError ? (tc.errors as Record<string, string>)[shownError] : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="flex flex-col gap-6">
        {/* address */}
        <section aria-labelledby="address-title" className="rounded-card border-2 border-line bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="address-title" className="flex items-center gap-2 text-xl font-extrabold">
              <MapPin aria-hidden="true" className="size-5" />
              {tc.address}
            </h2>
            {!adding ? (
              <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
                <Plus aria-hidden="true" className="size-4" />
                {tc.addAddress}
              </Button>
            ) : null}
          </div>

          {addresses.length ? (
            <div role="radiogroup" aria-labelledby="address-title" className="flex flex-col gap-2">
              {addresses.map((a) => {
                const checked = a.id === addressId;
                const details = [
                  a.building,
                  a.floor && `${tc.floor} ${a.floor}`,
                  a.apartment && `${tc.apartment} ${a.apartment}`,
                ]
                  .filter(Boolean)
                  .join("، ");
                return (
                  <label
                    key={a.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-button border-2 p-3 transition-colors",
                      checked ? "border-violet bg-mint-soft" : "border-line hover:border-mint",
                    )}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={checked}
                      onChange={() => setAddressId(a.id)}
                      className="mt-1 size-5 accent-[var(--violet)]"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-bold">{a.label}</span>
                      {details ? <span className="text-sm text-muted">{details}</span> : null}
                      {a.landmark ? <span className="text-xs text-muted">{a.landmark}</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : null}

          {adding ? (
            <form action={saveAddress} className="mt-4 grid gap-4 rounded-button bg-paper p-4 sm:grid-cols-2">
              <Input
                label={tc.label}
                name="label"
                required
                maxLength={40}
                placeholder={tc.labelPlaceholder}
              />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="zone" className="text-sm font-semibold">
                  {tc.area}
                </label>
                <select
                  id="zone"
                  name="zone"
                  required
                  value={zoneSlug}
                  onChange={(e) => pickZone(e.target.value)}
                  className="h-13 rounded-button border-2 border-line bg-card px-3 text-base focus:border-violet focus:outline-none"
                >
                  {zones.map((z) => (
                    <option key={z.slug} value={z.slug}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <Input label={tc.building} name="building" maxLength={120} className="sm:col-span-2" />
              <Input label={tc.floor} name="floor" maxLength={20} />
              <Input label={tc.apartment} name="apartment" maxLength={20} />
              <div className="sm:col-span-2">
                <Input label={tc.landmark} name="landmark" maxLength={120} />
              </div>
              <div className="sm:col-span-2">
                <LocationPicker
                  value={pin}
                  onChange={movePin}
                  labels={{
                    hint: tc.mapHint,
                    useLocation: tc.mapUseLocation,
                    locating: tc.mapLocating,
                    outside: tc.mapOutside,
                    denied: tc.mapDenied,
                  }}
                />
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" variant="dark" disabled={pending}>
                  {tc.saveAddress}
                </Button>
                {addresses.length ? (
                  <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                    {tc.cancel}
                  </Button>
                ) : null}
              </div>
            </form>
          ) : null}
        </section>

        {/* payment */}
        <section aria-labelledby="payment-title" className="rounded-card border-2 border-line bg-card p-5">
          <h2 id="payment-title" className="mb-4 text-xl font-extrabold">
            {tc.payment}
          </h2>
          <div role="radiogroup" aria-labelledby="payment-title" className="grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 rounded-button border-2 border-violet bg-mint-soft p-3">
              <input type="radio" name="payment" defaultChecked className="size-5 accent-[var(--violet)]" />
              <Banknote aria-hidden="true" className="size-5" />
              <span className="font-bold">{tc.cash}</span>
            </label>
            <label className="flex cursor-not-allowed items-center gap-3 rounded-button border-2 border-line p-3 opacity-60">
              <input type="radio" name="payment" disabled className="size-5" />
              <CreditCard aria-hidden="true" className="size-5" />
              <span className="font-bold">{tc.card}</span>
              <Badge tone="butter" className="ms-auto">
                {tc.soon}
              </Badge>
            </label>
          </div>
        </section>
      </div>

      {/* summary */}
      <aside
        aria-labelledby="summary-title"
        className="rounded-card border-2 border-line bg-card p-5 lg:sticky lg:top-6"
      >
        <h2 id="summary-title" className="mb-3 text-xl font-extrabold">
          {tc.summary}
        </h2>
        <CartPanel
          locale={locale}
          t={t.cart}
          showContinue={false}
          deliveryFee={exactFee}
          discount={discount}
        />

        <div className="mt-4 border-t-2 border-line pt-4">
          {promo?.ok ? (
            <div className="flex items-center gap-2 rounded-button border-2 border-dashed border-violet bg-mint-soft p-3">
              <TicketPercent aria-hidden="true" className="size-5 shrink-0" />
              <p className="flex-1 text-sm font-bold" role="status">
                {fill(tc.promoApplied, { code: promo.code, amount: formatEGP(promo.discount, locale) })}
              </p>
              <Button variant="ghost" size="icon" onClick={removePromo} aria-label={tc.promoRemove}>
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          ) : (
            <form action={applyPromo} className="flex flex-col gap-2">
              <label htmlFor="promo" className="flex items-center gap-2 text-sm font-semibold">
                <TicketPercent aria-hidden="true" className="size-4" />
                {tc.promo}
              </label>
              <div className="flex gap-2">
                <input
                  id="promo"
                  name="promo"
                  value={promoInput}
                  onChange={(e) => {
                    setPromoInput(e.target.value.toUpperCase());
                    // an old error belongs to the old code
                    if (promo && !promo.ok) setPromo(null);
                  }}
                  placeholder={tc.promoPlaceholder}
                  maxLength={32}
                  autoComplete="off"
                  dir="ltr"
                  aria-describedby="promo-status"
                  className="h-11 min-w-0 flex-1 rounded-button border-2 border-line bg-card px-3 font-mono tracking-wider uppercase focus:border-violet focus:outline-none"
                />
                <Button type="submit" variant="dark" disabled={checkingPromo || !promoInput.trim()}>
                  {tc.promoApply}
                </Button>
              </div>
              <p id="promo-status" role="status" className="min-h-5 text-sm font-semibold text-pink-ink">
                {checkingPromo ? (
                  <span className="text-muted">{tc.promoChecking}</span>
                ) : promo && !promo.ok ? (
                  tc.promoErrors[promo.error]
                ) : null}
              </p>
            </form>
          )}
        </div>
        <p
          role="alert"
          aria-live="assertive"
          className={cn(
            "mt-4 rounded-button bg-pink-soft p-3 text-sm font-semibold text-pink-ink",
            !errorText && "hidden",
          )}
        >
          {errorText}
        </p>
        <Button
          size="lg"
          className="mt-4 w-full justify-between"
          disabled={pending || belowMinimum || outsideZone}
          onClick={placeOrder}
        >
          <span>{pending ? tc.placing : tc.place}</span>
          <span>{formatEGP(total, locale)}</span>
        </Button>
        <p className="mt-2 text-center text-xs text-muted">
          {fill(tc.cashNote, { total: formatEGP(total, locale) })}
        </p>
      </aside>
    </div>
  );
}

/** Centre of an area, falling back to the first zone (Cairo-ish) when unknown. */
function centerOf(slug: string | undefined): LatLng {
  const zone = zoneShapes.find((z) => z.slug === slug) ?? zoneShapes[0];
  return zoneCenter(zone);
}
