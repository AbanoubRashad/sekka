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

/**
 * An order line's name in the reader's language. Lines keep both names (`names_snapshot`, migration
 * 000013); `name_snapshot` is the one the customer saw and covers anything older or malformed.
 */
export function lineName(line: { name_snapshot: string; names_snapshot?: unknown }, locale: Locale): string {
  const names = line.names_snapshot;
  if (names && typeof names === "object" && !Array.isArray(names)) {
    const name = (names as Record<string, unknown>)[locale];
    if (typeof name === "string" && name.trim()) return name;
  }
  return line.name_snapshot;
}

export const ORDER_STEPS = ["placed", "accepted", "preparing", "ready", "picked_up", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STEPS)[number] | "cancelled";
