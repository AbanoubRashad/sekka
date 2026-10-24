import type { Locale } from "@/i18n/config";

const EASTERN_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Western digits in a string to Eastern Arabic digits. */
export function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => EASTERN_DIGITS[Number(d)]);
}

/** Money is stored as integer piasters (1 EGP = 100 piasters). */
export function formatEGP(piasters: number, locale: Locale): string {
  const pounds = piasters / 100;
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    maximumFractionDigits: pounds % 1 === 0 ? 0 : 2,
  }).format(pounds);
  return locale === "ar" ? `${amount} ج.م` : `EGP ${amount}`;
}
