import type { Locale } from "@/i18n/config";

const EASTERN_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Western digits in a string to Eastern Arabic digits. */
export function toArabicDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => EASTERN_DIGITS[Number(d)]);
}

const numberLocale = (locale: Locale) => (locale === "ar" ? "ar-EG" : "en-EG");

/** Plain number in the locale's numeral system (Eastern Arabic digits for ar). */
export function formatNumber(value: number, locale: Locale, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(numberLocale(locale), options).format(value);
}

/** Money is stored as integer piasters (1 EGP = 100 piasters). */
export function formatEGP(piasters: number, locale: Locale): string {
  const pounds = piasters / 100;
  const amount = formatNumber(pounds, locale, { maximumFractionDigits: pounds % 1 === 0 ? 0 : 2 });
  return locale === "ar" ? `${amount} ج.م` : `EGP ${amount}`;
}
