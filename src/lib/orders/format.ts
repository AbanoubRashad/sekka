import type { Locale } from "@/i18n/config";

const zone = "Africa/Cairo";
const loc = (locale: Locale) => (locale === "ar" ? "ar-EG" : "en-EG");

export function formatTime(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(loc(locale), { hour: "numeric", minute: "2-digit", timeZone: zone }).format(
    new Date(iso),
  );
}

export function formatDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(loc(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  }).format(new Date(iso));
}

export const ORDER_STEPS = ["placed", "accepted", "preparing", "ready", "picked_up", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STEPS)[number] | "cancelled";
