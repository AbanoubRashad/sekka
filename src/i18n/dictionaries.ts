import { locale } from "next/root-params";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";

const dictionaries = {
  ar: () => import("./messages/ar.json").then((m) => m.default),
  en: () => import("./messages/en.json").then((m) => m.default),
};

export type Dictionary = Awaited<ReturnType<(typeof dictionaries)["ar"]>>;

/** Current locale from the root `[locale]` segment (Server Components only). */
export async function getLocale(): Promise<Locale> {
  const value = await locale();
  if (!isLocale(value)) notFound();
  return value;
}

/** Dictionary for an explicit locale (e.g. previews that show both languages). */
export async function loadDictionary(target: Locale): Promise<Dictionary> {
  return dictionaries[target]();
}

/** Dictionary for the current locale (Server Components only). */
export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()]();
}
